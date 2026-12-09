/**
 * Site Worker: one Worker on one hostname serves the website (static assets) and the API under
 * /v1, so there is no second host and no CORS. Used by wrangler.preview.jsonc (private preview
 * behind Cloudflare Access) and wrangler.production.jsonc (https://kunuzalmihrab.com).
 *   www.kunuzalmihrab.com/… → https://kunuzalmihrab.com/… (301, path and query kept)
 *   /                      → /ar (301; Arabic is the default locale)
 *   /audio-timing/…, /offline-audio/… → follow-along timing and offline audio (src/audio-proxy.ts)
 */
import { handleAudioRoute, isAudioRoute } from "./audio-proxy";
import api, { type Env } from "./index";

interface SiteEnv extends Env {
  ASSETS: Fetcher;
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
    if (request.method === "GET" && isAudioRoute(url.pathname)) return handleAudioRoute(request, env);
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<SiteEnv>;
