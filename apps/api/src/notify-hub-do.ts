/** Durable Object wrapper for the notification hub (logic in src/notify-hub.ts). */
import { DurableObject } from "cloudflare:workers";
import { Hub, type HubEvent } from "./notify-hub";

interface HubEnv {
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
}

export class NotifyHub extends DurableObject<HubEnv> {
  private hub: Hub;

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
        if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;
        const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text, disable_web_page_preview: true }),
        }).catch(() => null);
        if (!r?.ok)
          console.error(JSON.stringify({ level: "error", route: "notify-hub", status: r?.status ?? 0 }));
      },
    );
  }

  /** One event (POST body: HubEvent). */
  override async fetch(request: Request): Promise<Response> {
    const e = (await request.json()) as HubEvent;
    await this.hub.handle(e);
    return new Response(null, { status: 204 });
  }

  override async alarm(): Promise<void> {
    await this.hub.flush();
  }
}
