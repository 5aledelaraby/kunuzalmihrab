/**
 * Site Worker: one Worker on one hostname serves the website (static assets) and the API under
 * /v1, so there is no second host and no CORS. Used by wrangler.preview.jsonc (private preview
 * behind Cloudflare Access) and wrangler.production.jsonc (https://kunuzalmihrab.com).
 *   www.kunuzalmihrab.com/… → https://kunuzalmihrab.com/… (301, path and query kept)
 *   /                      → /ar (301; Arabic is the default locale)
 *   /audio-timing/…, /offline-audio/… → follow-along timing and offline audio (src/audio-proxy.ts)
 *   /qf/…                    → Quran Foundation Content API with our credentials (src/qf-proxy.ts)
 *   POST /t               → visit notifications to the owner's Telegram (src/notify.ts)
 */
import { handleQf, handleQfAudio, isQfAudioRoute, isQfRoute, type QfEnv } from "./qf-proxy";
import { handleAudioRoute, isAudioRoute } from "./audio-proxy";
import api, { type Env } from "./index";
import { handleNotify } from "./notify";
import { runWatch } from "./watch";

interface SiteEnv extends Env, QfEnv {
  ASSETS: Fetcher;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  /** Site watch state (production only). */
  WATCH?: KVNamespace;
}

const CANONICAL_HOST = "kunuzalmihrab.com";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.hostname === `www.${CANONICAL_HOST}`) {
      url.hostname = CANONICAL_HOST;
      url.protocol = "https:";
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname === "/") {
      url.pathname = "/ar";
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname === "/v1" || url.pathname.startsWith("/v1/")) return api.fetch(request, env, ctx);
    if (request.method === "GET" && isQfAudioRoute(url.pathname)) return handleQfAudio(request, env, ctx);
    if (request.method === "GET" && isAudioRoute(url.pathname)) return handleAudioRoute(request, env);
    if (url.pathname === "/t") return handleNotify(request, env, ctx);
    if (isQfRoute(url.pathname)) return handleQf(request, env, ctx);
    const res = await env.ASSETS.fetch(request);
    if (res.status !== 404) return res;
    // A missing page must not be cached (a cached 404 can outlive the fix on phones).
    const missing = new Response(res.body, res);
    missing.headers.set("cache-control", "no-store");
    return missing;
  },
  /** Hourly site watch (production only: the cron is set in wrangler.production.jsonc). */
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(
      runWatch(env, new Date()).catch((err: unknown) =>
        console.error(JSON.stringify({ level: "error", route: "watch", error: String(err) })),
      ),
    );
  },
} satisfies ExportedHandler<SiteEnv>;
