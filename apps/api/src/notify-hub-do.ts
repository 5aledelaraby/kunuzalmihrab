/**
 * Durable Object wrapper. One class, three instances by name: the owner's Telegram messages
 * (src/notify-hub.ts), the Quran Foundation tokens (src/qf-tokens.ts), and "push", the notifications of
 * visitors (src/push-hub.ts). A class of its own for each would need a migration, and taking the feature
 * back out would then stop every later deploy.
 */
import { DurableObject } from "cloudflare:workers";
import { Hub, type HubEvent } from "./notify-hub";
import { PushHub, type Ask, type Words } from "./push-hub";
import { handOut, TokenCache, type Entry, type TokenAsk, type TokenEnv } from "./qf-tokens";

interface HubEnv extends TokenEnv {
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  /** The site's own files (production), for the words of a notification. */
  ASSETS?: Fetcher;
}

export class NotifyHub extends DurableObject<HubEnv> {
  private hub: Hub;
  /** Used only by the instance that holds the Quran Foundation tokens (src/qf-tokens.ts). */
  private tokens = new TokenCache();
  /** Used only by the instance that sends notifications to visitors (src/push-hub.ts). */
  private pushes: PushHub | null = null;
  private tell: (text: string) => Promise<boolean>;

  constructor(ctx: DurableObjectState, env: HubEnv) {
    super(ctx, env);
    const storage = ctx.storage;
    const tell = async (text: string) => {
      if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return false;
      const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text, disable_web_page_preview: true }),
      }).catch(() => null);
      if (!r?.ok)
        console.error(JSON.stringify({ level: "error", route: "notify-hub", status: r?.status ?? 0 }));
      return Boolean(r?.ok);
    };
    this.tell = tell;
    this.hub = new Hub(
      {
        get: <T>(k: string) => storage.get<T>(k),
        put: (k, v) => storage.put(k, v),
        getAlarm: () => storage.getAlarm(),
        setAlarm: (at) => storage.setAlarm(at),
      },
      tell,
    );
  }

  private push(): PushHub {
    const { storage } = this.ctx;
    this.pushes ??= new PushHub(
      {
        sql: <T>(query: string, ...values: (string | number | null)[]) =>
          storage.sql.exec(query, ...values).toArray() as T[],
        get: <T>(k: string) => storage.get<T>(k),
        put: (k, v) => storage.put(k, v),
        getAlarm: () => storage.getAlarm(),
        setAlarm: (at) => storage.setAlarm(at),
      },
      {
        words: async (lang) => {
          const res = await this.env.ASSETS?.fetch("https://site/data/push/words.json");
          const words = res?.ok ? (await res.json<Record<string, Words>>())[lang] : undefined;
          if (!words) throw new Error(`push_words_http_${res?.status ?? 0}`);
          return words;
        },
        call: (url, init) => fetch(url, init),
        tell: this.tell,
      },
    );
    return this.pushes;
  }

  private async pushRequest(path: string, request: Request): Promise<Response> {
    const push = this.push();
    if (path === "/push/key") return Response.json({ key: (await push.siteKey()).pub });
    if (path === "/push/wake") {
      await push.wake();
      return Response.json({});
    }
    // From here on this instance's alarm is for sending (see alarm).
    if (!(await this.ctx.storage.get("role"))) await this.ctx.storage.put("role", "push");
    const state = await push.save((await request.json()) as Ask);
    return Response.json({ state }, { status: { on: 200, off: 200, full: 503, refused: 422 }[state] });
  }

  /** One event (POST body: HubEvent), or on /token a Quran Foundation token (body: TokenAsk). */
  override async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith("/push/")) return this.pushRequest(pathname, request);
    if (pathname === "/token") {
      const storage = this.ctx.storage;
      const entry = await handOut(
        this.env,
        this.tokens,
        {
          get: (service) => storage.get<Entry>(`qf:${service}`),
          put: (service, value) => storage.put(`qf:${service}`, value),
        },
        (await request.json()) as TokenAsk,
        (job) => this.ctx.waitUntil(job),
      );
      return Response.json(entry);
    }
    const e = (await request.json()) as HubEvent;
    return new Response(null, { status: (await this.hub.handle(e)) ? 204 : 502 });
  }

  override async alarm(info?: AlarmInvocationInfo): Promise<void> {
    if ((await this.ctx.storage.get("role")) === "push") await this.push().alarm(info?.retryCount);
    else await this.hub.flush();
  }
}
