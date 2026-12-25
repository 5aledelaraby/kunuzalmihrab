/**
 * Site Worker: one Worker on one hostname serves the website (static assets) and the API under
 * /v1, so there is no second host and no CORS. Used by wrangler.preview.jsonc (private preview
 * behind Cloudflare Access) and wrangler.production.jsonc (https://kunuzalmihrab.com).
 *   www.kunuzalmihrab.com/… → https://kunuzalmihrab.com/… (301, path and query kept)
 *   /                      → /ar (301; Arabic is the default locale)
 *   /audio-timing/…, /offline-audio/… → follow-along timing and offline audio (src/audio-proxy.ts)
 *   /qf/…                    → Quran Foundation Content API with our credentials (src/qf-proxy.ts)
 *   POST /t               → visit notifications to the owner's Telegram (src/notify.ts)
 *   POST /recite          → speech to text for reciting from memory (src/recite.ts)
 *   /auth/quran/…, /qf-user/… → sign-in with Quran ID and the signed-in user's sync (src/quran-id.ts)
 * In production only these addresses reach this code (run_worker_first in wrangler.production.jsonc);
 * everything else is served as static files by Cloudflare directly.
 */
import { postDailyAyah } from "./daily-post";
import { handleQf, handleQfAudio, isQfAudioRoute, isQfRoute, type QfEnv } from "./qf-proxy";
import { handleAudioRoute, isAudioRoute } from "./audio-proxy";
import api, { type Env } from "./index";
import { handleNotify } from "./notify";
import { handleRecite, type ReciteEnv } from "./recite";
import { cleanQuranIdSessions, handleQuranId, isQidRoute, type QidEnv } from "./quran-id";
import { runWatch } from "./watch";
import { postIntro, postToFacebook } from "./facebook-post";

export { NotifyHub } from "./notify-hub-do";

interface SiteEnv extends Env, QfEnv, ReciteEnv, QidEnv {
  ASSETS: Fetcher;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  /** The channel for the daily ayah (@name; empty = off). */
  TELEGRAM_CHANNEL?: string;
  /** The Facebook page's access token (secret; empty = no posts). */
  FB_PAGE_TOKEN?: string;
  /** Site watch state (production only). */
  WATCH?: KVNamespace;
  /** Notification hub (production only, src/notify-hub.ts). */
  NOTIFY_HUB?: DurableObjectNamespace;
}

const CANONICAL_HOST = "kunuzalmihrab.com";
/** /{lang}/{path} for pages made only in Arabic and English (FULL_LOCALES in @mihrab/i18n). */
const FULL_ONLY_PATH =
  /^\/([a-z]{2})\/(quran\/(?:page|hizb)(?:\/.*)?|reciters\/.+|hadith\/.+|tajweed(?:\/.+)?|books\/.+|stories(?:\/.+)?|duas\/.+|library|encyclopedia(?:\/.+)?|sources)$/;
/** Books taken out of the library because no clean copy of their text was found → their subject. */
const RETIRED_BOOKS: Record<string, string> = {
  "maalim-sunan": "hadith-commentary",
  "dalil-falihin": "hadith-commentary",
  "fatawa-hadithiyya": "fiqh-general",
  "hujjat-allah-baligha": "usul",
};
/** /{lang}/{path} for the memorization articles and the guides, written in a few more languages. */
const ARTICLE_PATH = /^\/([a-z]{2})\/(hifz\/.+|guides(?:\/.+)?)$/;
const ARTICLE_LANGS = new Set([
  "ar",
  "en",
  "id",
  "ur",
  "fa",
  "pt",
  "it",
  "nl",
  "sq",
  "th",
  "sw",
  "vi",
  "zh",
  "tr",
  "fr",
  "bn",
  "ms",
  "es",
  "ru",
]);

/**
 * Edge cache for GET answers that are the same for everyone (API lists and search, follow-along
 * timing, Quran Foundation audio redirects): a cached answer is returned from the Cloudflare
 * location near the visitor without touching the database or the upstream services. Only 200
 * answers marked public are kept, for as long as their cache-control allows.
 */
async function edgeCached(
  request: Request,
  ctx: ExecutionContext,
  run: () => Promise<Response>,
): Promise<Response> {
  if (request.method !== "GET") return run();
  const cache = (caches as unknown as { default: Cache }).default;
  const key = new Request(request.url, { method: "GET" });
  const hit = await cache.match(key);
  if (hit) return hit;
  const res = await run();
  const cc = res.headers.get("cache-control") ?? "";
  if ((res.status === 200 || res.status === 302) && /public/.test(cc) && !/no-store|private/.test(cc))
    ctx.waitUntil(cache.put(key, res.clone()).catch(() => undefined));
  return res;
}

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
    const book = /^\/(ar|en)\/books\/([a-z-]+)$/.exec(url.pathname);
    const subject = RETIRED_BOOKS[book?.[2] ?? ""];
    if (book && subject) {
      url.pathname = `/${book[1]}/books/subject/${subject}`;
      return Response.redirect(url.toString(), 301);
    }
    // Pages that exist only in Arabic and English: other languages go to the English page.
    const fullOnly = FULL_ONLY_PATH.exec(url.pathname);
    if (fullOnly && fullOnly[1] !== "ar" && fullOnly[1] !== "en") {
      url.pathname = `/en/${fullOnly[2]}`;
      return Response.redirect(url.toString(), 302);
    }
    const article = ARTICLE_PATH.exec(url.pathname);
    if (article && !ARTICLE_LANGS.has(article[1]!)) {
      url.pathname = `/en/${article[2]}`;
      return Response.redirect(url.toString(), 302);
    }
    if (url.pathname === "/v1" || url.pathname.startsWith("/v1/"))
      return edgeCached(request, ctx, () => Promise.resolve(api.fetch(request, env, ctx)));
    if (request.method === "GET" && isQfAudioRoute(url.pathname))
      return url.pathname.startsWith("/offline-audio/")
        ? handleQfAudio(request, env, ctx)
        : edgeCached(request, ctx, () => handleQfAudio(request, env, ctx));
    if (request.method === "GET" && isAudioRoute(url.pathname))
      return url.pathname.startsWith("/offline-audio/")
        ? handleAudioRoute(request, env)
        : edgeCached(request, ctx, () => handleAudioRoute(request, env));
    if (url.pathname === "/geo") return geo(request);
    if (url.pathname === "/fb/intro" && request.method === "POST") return postIntro(env);
    if (url.pathname === "/.well-known/assetlinks.json") return assetLinks();
    if (url.pathname === "/t") return handleNotify(request, env, ctx);
    if (url.pathname === "/recite") return handleRecite(request, env);
    if (isQfRoute(url.pathname)) return handleQf(request, env, ctx);
    if (isQidRoute(url.pathname)) return handleQuranId(request, env, ctx);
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
    ctx.waitUntil(
      cleanQuranIdSessions(env, new Date()).catch((err: unknown) =>
        console.error(JSON.stringify({ level: "error", route: "quran-id-clean", error: String(err) })),
      ),
    );
    ctx.waitUntil(
      postToFacebook(env, new Date()).catch((err: unknown) =>
        console.error(JSON.stringify({ level: "error", route: "facebook-post", error: String(err) })),
      ),
    );
    ctx.waitUntil(
      postDailyAyah(env, new Date()).catch((err: unknown) =>
        console.error(JSON.stringify({ level: "error", route: "daily-post", error: String(err) })),
      ),
    );
  },
} satisfies ExportedHandler<SiteEnv>;

/**
 * GET /geo: the visitor's approximate place from Cloudflare's network data (city level), for the
 * prayer-times page's first view before the visitor shares a precise location. Nothing is kept.
 */
/**
 * Digital Asset Links: lets the Android app (com.kunuzalmihrab.app, a Trusted Web Activity) open
 * the site full screen, without an address bar. One fingerprint per key that signs the app: the
 * owner's upload key, and Google Play's app signing key once the app is on Play.
 */
const ANDROID_APP = "com.kunuzalmihrab.app";
const ANDROID_FINGERPRINTS = [
  // Upload key (created 2026-12-18, kept by the owner).
  "C9:28:8E:04:20:71:18:0C:44:E0:F8:A1:96:C4:1C:24:CE:FA:35:04:DC:1C:67:F7:6E:B1:D6:47:FB:0F:4C:E3",
];
function assetLinks(): Response {
  return new Response(
    JSON.stringify([
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: ANDROID_APP,
          sha256_cert_fingerprints: ANDROID_FINGERPRINTS,
        },
      },
    ]),
    { headers: { "content-type": "application/json", "cache-control": "public, max-age=3600" } },
  );
}

function geo(request: Request): Response {
  const cf = (request as unknown as { cf?: Record<string, unknown> }).cf ?? {};
  const num = (v: unknown) => (typeof v === "string" || typeof v === "number" ? Number(v) : NaN);
  const lat = num(cf.latitude);
  const lon = num(cf.longitude);
  const str = (v: unknown) => (typeof v === "string" ? v.slice(0, 80) : null);
  const body =
    Number.isFinite(lat) && Number.isFinite(lon)
      ? { lat, lon, city: str(cf.city), country: str(cf.country), timezone: str(cf.timezone) }
      : { lat: null, lon: null, city: null, country: str(cf.country), timezone: str(cf.timezone) };
  return new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store" },
  });
}
