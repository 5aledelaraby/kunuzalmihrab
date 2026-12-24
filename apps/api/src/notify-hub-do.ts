/** Durable Object wrapper for the notification hub (logic in src/notify-hub.ts). */
import { DurableObject } from "cloudflare:workers";
import { Hub, type HubEvent } from "./notify-hub";
import { handOut, TokenCache, type Entry, type TokenAsk, type TokenEnv } from "./qf-tokens";

interface HubEnv extends TokenEnv {
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
}

export class NotifyHub extends DurableObject<HubEnv> {
  private hub: Hub;
  /** Used only by the instance that holds the Quran Foundation tokens (src/qf-tokens.ts). */
  private tokens = new TokenCache();

  constructor(ctx: DurableObjectState, env: HubEnv) {
    super(ctx, env);
    const storage = ctx.storage;
    this.hub = new Hub(
      {
        get: <T>(k: string) => storage.get<T>(k),
        put: (k, v) => storage.put(k, v),
        getAlarm: () => storage.getAlarm(),
        setAlarm: (at) => storage.setAlarm(at),
      },
      async (text) => {
        if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return false;
        const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text, disable_web_page_preview: true }),
        }).catch(() => null);
        if (!r?.ok)
          console.error(JSON.stringify({ level: "error", route: "notify-hub", status: r?.status ?? 0 }));
        return Boolean(r?.ok);
      },
    );
  }

  /** One event (POST body: HubEvent), or on /token a Quran Foundation token (body: TokenAsk). */
  override async fetch(request: Request): Promise<Response> {
    if (new URL(request.url).pathname === "/token") {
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

  override async alarm(): Promise<void> {
    await this.hub.flush();
  }
}
