/**
 * Private preview: one Worker on one hostname serves the website (static assets) and the API
 * under /v1, so a single Cloudflare Access application protects both and no CORS is involved.
 * Used only by wrangler.preview.jsonc; production keeps the two Workers separate.
 */
import api, { type Env } from "./index";

interface PreviewEnv extends Env {
  ASSETS: Fetcher;
}

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname === "/v1" || pathname.startsWith("/v1/")) return api.fetch(request, env, ctx);
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<PreviewEnv>;
