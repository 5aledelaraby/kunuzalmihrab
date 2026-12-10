/**
 * GET /qf/<path> → Quran Foundation Content API v4, called from our server with the site's
 * production credentials (Worker secrets QF_CLIENT_ID / QF_CLIENT_SECRET, set by the deploy).
 * The browser never sees the credentials; answers are cached at the edge for a day.
 * If the credentials are missing or Quran Foundation is unavailable, the same path is read from
 * the public Quran.com v4 API, so readers keep their tafsir and translations either way.
 *
 * Only read endpoints the site uses are allowed (see ALLOWED).
 */
export interface QfEnv {
  QF_CLIENT_ID?: string;
  QF_CLIENT_SECRET?: string;
}

const AUTH = "https://oauth2.quran.foundation/oauth2/token";
const API = "https://apis.quran.foundation/content/api/v4";
const PUBLIC_API = "https://api.quran.com/api/v4";
/** The read scopes a new server app holds by default (Quran Foundation docs, Dec 2026). */
const SCOPES = [
  "content.quran.read",
  "content.translations.read",
  "content.tafsirs.read",
  "content.audio.read",
  "content.metadata.read",
  "content.hadith.read",
  "content.answers.read",
].join(" ");

const ALLOWED = [
  /^chapters(\/\d{1,3}(\/info)?)?$/,
  /^verses\/(by_chapter\/\d{1,3}|by_key\/\d{1,3}:\d{1,3}|by_page\/\d{1,3}|by_juz\/\d{1,2}|random)$/,
  /^tafsirs\/\d{1,5}\/(by_ayah\/\d{1,3}:\d{1,3}|by_chapter\/\d{1,3})$/,
  /^translations\/\d{1,5}\/by_chapter\/\d{1,3}$/,
  /^resources\/(translations|tafsirs|recitations|chapter_reciters|languages|chapter_infos)$/,
  /^recitations\/\d{1,5}\/by_chapter\/\d{1,3}$/,
  /^chapter_recitations\/\d{1,5}(\/\d{1,3})?$/,
];

export const isQfRoute = (path: string) => path.startsWith("/qf/");

let cached: { token: string; until: number } | null = null;

async function token(env: QfEnv): Promise<string | null> {
  if (!env.QF_CLIENT_ID || !env.QF_CLIENT_SECRET) return null;
  if (cached && cached.until > Date.now()) return cached.token;
  const res = await fetch(AUTH, {
    method: "POST",
    headers: {
      authorization: `Basic ${btoa(`${env.QF_CLIENT_ID}:${env.QF_CLIENT_SECRET}`)}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "client_credentials", scope: SCOPES }),
  });
  if (!res.ok) {
    console.error(JSON.stringify({ level: "error", route: "qf", error: `token HTTP ${res.status}` }));
    return null;
  }
  const body = (await res.json()) as { access_token: string; expires_in?: number };
  cached = {
    token: body.access_token,
    until: Date.now() + Math.max(60, (body.expires_in ?? 3600) - 120) * 1000,
  };
  return cached.token;
}

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

export async function handleQf(request: Request, env: QfEnv, ctx: ExecutionContext): Promise<Response> {
  if (request.method !== "GET") return json({ error: "method not allowed" }, 405);
  const url = new URL(request.url);
  const path = url.pathname.slice("/qf/".length);
  if (!ALLOWED.some((r) => r.test(path))) return json({ error: "not found" }, 404);
  // Keep only simple query parameters.
  const query = new URLSearchParams();
  for (const [k, v] of url.searchParams) {
    if (/^[a-z_]{1,30}$/.test(k) && /^[\w,.:-]{0,200}$/.test(v)) query.set(k, v);
  }
  const qs = query.toString();
  const cacheKey = new Request(`https://kunuzalmihrab.com/qf/${path}${qs ? `?${qs}` : ""}`);
  const cache = (caches as unknown as { default: Cache }).default;
  const hit = await cache.match(cacheKey);
  if (hit) return hit;

  let upstream: Response | null = null;
  let source = "qf";
  const access = await token(env);
  if (access) {
    upstream = await fetch(`${API}/${path}${qs ? `?${qs}` : ""}`, {
      headers: { "x-auth-token": access, "x-client-id": env.QF_CLIENT_ID!, accept: "application/json" },
    }).catch(() => null);
    if (upstream?.status === 401) cached = null; // the next request asks for a new token
  }
  if (!upstream || !upstream.ok) {
    source = "public";
    upstream = await fetch(`${PUBLIC_API}/${path}${qs ? `?${qs}` : ""}`, {
      headers: { accept: "application/json" },
    }).catch(() => null);
  }
  if (!upstream || !upstream.ok) return json({ error: "unavailable" }, 502);
  const out = new Response(upstream.body, {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": path.startsWith("verses/random") ? "no-store" : "public, max-age=86400",
      "x-content-source": source,
    },
  });
  if (!path.startsWith("verses/random")) ctx.waitUntil(cache.put(cacheKey, out.clone()));
  return out;
}
