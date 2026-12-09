import { createApp } from "./app";
import type { RateLimiter } from "./context";
import { parseConfig } from "./config";

export interface Env {
  DB: D1Database;
  RATE_LIMITER?: RateLimiter;
  ENVIRONMENT: string;
  ALLOW_UNVERIFIED_LICENSES?: string;
  PUBLISH_PENDING_IN_PRODUCTION?: string;
  ALLOWED_ORIGINS?: string;
  APP_VERSION?: string;
}

let cached: { env: Env; app: ReturnType<typeof createApp> } | null = null;

function appFor(env: Env) {
  if (cached?.env !== env) {
    cached = {
      env,
      app: createApp({
        db: env.DB,
        config: parseConfig(env as unknown as Record<string, unknown>),
        ...(env.RATE_LIMITER ? { rateLimiter: env.RATE_LIMITER } : {}),
      }),
    };
  }
  return cached.app;
}

export default {
  async fetch(request, env, ctx) {
    const app = appFor(env);
    // Edge cache for public GET responses (Quran data is stable; see CACHE policies).
    if (request.method === "GET" && !request.headers.has("origin")) {
      const cache = caches.default;
      const hit = await cache.match(request);
      if (hit) return hit;
      const res = await app.fetch(request, env, ctx);
      if (res.ok && (res.headers.get("cache-control") ?? "").includes("s-maxage")) {
        ctx.waitUntil(cache.put(request, res.clone()));
      }
      return res;
    }
    return app.fetch(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
