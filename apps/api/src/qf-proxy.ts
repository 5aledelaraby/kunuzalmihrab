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
  "content.reflections.read",
].join(" ");

const ALLOWED = [
  /^chapters(\/\d{1,3}(\/info)?)?$/,
  /^verses\/(by_chapter\/\d{1,3}|by_key\/\d{1,3}:\d{1,3}|by_page\/\d{1,3}|by_juz\/\d{1,2}|random)$/,
  /^tafsirs\/\d{1,5}\/(by_ayah\/\d{1,3}:\d{1,3}|by_chapter\/\d{1,3})$/,
  /^translations\/\d{1,5}\/by_chapter\/\d{1,3}$/,
  /^resources\/(translations|tafsirs|recitations|chapter_reciters|languages|chapter_infos)$/,
  /^recitations\/\d{1,5}\/by_chapter\/\d{1,3}$/,
  /^chapter_recitations\/\d{1,5}(\/\d{1,3})?$/,
  /^answers\/(by_ayah\/\d{1,3}:\d{1,3}|count_within_range)$/,
  /^hadith_references\/(by_ayah\/\d{1,3}:\d{1,3}\/hadiths|count_within_range)$/,
  /^quran-reflect\/v1\/posts\/feed$/,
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
    const key =
      /^[A-Za-z_]{1,30}$/.test(k) || /^filter\[[A-Za-z]{1,30}\](\[\d\]\[[A-Za-z]{1,20}\])?$/.test(k);
    if (key && /^[\w,.:-]{0,200}$/.test(v)) query.set(k, v);
  }
  const qs = query.toString();
  const cacheKey = new Request(`https://kunuzalmihrab.com/qf/${path}${qs ? `?${qs}` : ""}`);
  const cache = (caches as unknown as { default: Cache }).default;
  const hit = await cache.match(cacheKey);
  if (hit) return hit;

  let upstream: Response | null = null;
  let source = "qf";
  let qfStatus = 0;
  const access = await token(env);
  if (access) {
    upstream = await fetch(`${API}/${path}${qs ? `?${qs}` : ""}`, {
      headers: { "x-auth-token": access, "x-client-id": env.QF_CLIENT_ID!, accept: "application/json" },
    }).catch(() => null);
    if (upstream?.status === 401) cached = null; // the next request asks for a new token
    qfStatus = upstream?.status ?? 0;
  }
  if (!upstream || !upstream.ok) {
    source = "public";
    upstream = await fetch(`${PUBLIC_API}/${path}${qs ? `?${qs}` : ""}`, {
      headers: { accept: "application/json" },
    }).catch(() => null);
  }
  // The status from Quran Foundation (never its body or our credentials) helps tell a missing
  // permission (403) from an outage.
  if (!upstream || !upstream.ok) return json({ error: "unavailable", qf: qfStatus }, 502);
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

/* ── Quran.com recitations with word timing ──────────────────────────────────────────────────
 * Catalogue ids 900000 + Quran Foundation chapter-reciter id (apps/website/src/lib/qf-reciters.ts).
 *   GET /qf-audio/{qf}/{NNN}.mp3              → redirect to that surah's audio file
 *   GET /audio-timing/{9000xx}/{surah}.json   → ayah and word timing (follow-along)
 *   GET /offline-audio/{9000xx}/{surah}.mp3   → the file from this origin (saved for offline)
 */
export const QF_ID_BASE = 900_000;
const QF_RECITER_IDS = new Set([7, 6, 12, 9, 2, 1, 3, 10, 13, 4, 5, 19, 159, 174]);
const QF_AUDIO = /^\/qf-audio\/(\d{1,4})\/(\d{3})\.mp3$/;
const QF_TIMING = /^\/audio-timing\/(9\d{5})\/(\d{1,3})\.json$/;
const QF_OFFLINE = /^\/offline-audio\/(9\d{5})\/(\d{1,3})\.mp3$/;

export const isQfAudioRoute = (path: string) =>
  QF_AUDIO.test(path) || QF_TIMING.test(path) || QF_OFFLINE.test(path);

interface ChapterRecitation {
  audio_file?: {
    audio_url?: string;
    timestamps?: {
      verse_key?: string;
      timestamp_from?: number;
      timestamp_to?: number;
      segments?: unknown[];
    }[];
  };
}

const allowedAudioHost = (u: URL) =>
  u.protocol === "https:" &&
  ["download.quranicaudio.com", "audio.qurancdn.com", "verses.quran.foundation"].some(
    (h) => u.hostname === h || u.hostname.endsWith(`.${h}`),
  );

async function chapterRecitation(qf: number, surah: number, env: QfEnv, ctx: ExecutionContext) {
  const res = await handleQf(
    new Request(`https://kunuzalmihrab.com/qf/chapter_recitations/${qf}/${surah}?segments=true`),
    env,
    ctx,
  );
  if (!res.ok) return null;
  return ((await res.json()) as ChapterRecitation).audio_file ?? null;
}

function parseIds(m: RegExpExecArray, fromCatalogId: boolean): { qf: number; surah: number } | null {
  const qf = fromCatalogId ? Number(m[1]) - QF_ID_BASE : Number(m[1]);
  const surah = Number(m[2]);
  return QF_RECITER_IDS.has(qf) && surah >= 1 && surah <= 114 ? { qf, surah } : null;
}

export async function handleQfAudio(request: Request, env: QfEnv, ctx: ExecutionContext): Promise<Response> {
  const path = new URL(request.url).pathname;
  const audio = QF_AUDIO.exec(path);
  const timing = audio ? null : QF_TIMING.exec(path);
  const offline = audio || timing ? null : QF_OFFLINE.exec(path);
  const m = audio ?? timing ?? offline;
  const ids = m ? parseIds(m, !audio) : null;
  if (!ids) return json({ error: "not found" }, 404);
  const file = await chapterRecitation(ids.qf, ids.surah, env, ctx);
  if (!file?.audio_url) return json({ error: "unavailable" }, 502);
  let src: URL;
  try {
    src = new URL(file.audio_url);
  } catch {
    return json({ error: "unavailable" }, 502);
  }
  if (!allowedAudioHost(src)) return json({ error: "unavailable" }, 502);

  if (audio) {
    return new Response(null, {
      status: 302,
      headers: { location: src.toString(), "cache-control": "public, max-age=86400" },
    });
  }
  if (timing) {
    const ayahs = (file.timestamps ?? []).flatMap((t) => {
      const ayah = Number(t.verse_key?.split(":")[1]);
      if (
        !Number.isInteger(ayah) ||
        typeof t.timestamp_from !== "number" ||
        typeof t.timestamp_to !== "number"
      )
        return [];
      const words = (t.segments ?? []).flatMap((s) =>
        Array.isArray(s) && s.length >= 3 && s.slice(0, 3).every((x) => typeof x === "number") && s[2] > s[1]
          ? [[s[0], s[1], s[2]] as [number, number, number]]
          : [],
      );
      return [{ ayah, start: t.timestamp_from, end: t.timestamp_to, words }];
    });
    if (ayahs.length === 0) return json({ error: "no timing" }, 404);
    return new Response(JSON.stringify({ recitation: QF_ID_BASE + ids.qf, surah: ids.surah, ayahs }), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "public, max-age=604800",
      },
    });
  }
  const res = await fetch(src.toString(), {
    cf: { cacheEverything: true, cacheTtl: 604_800 },
  } as RequestInit);
  if (!res.ok || !res.body) return json({ error: "unavailable" }, 502);
  const headers = new Headers({ "content-type": "audio/mpeg", "cache-control": "public, max-age=604800" });
  const length = res.headers.get("content-length");
  if (length) headers.set("content-length", length);
  return new Response(res.body, { status: 200, headers });
}
