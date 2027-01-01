/**
 * GET /qf/<path> → Quran Foundation Content API v4, called from our server with the site's
 * production credentials (Worker secrets QF_CLIENT_ID / QF_CLIENT_SECRET, set by the deploy).
 * The browser never sees the credentials; answers are cached at the edge for a day.
 * If the credentials are missing or Quran Foundation is unavailable, the same path is read from
 * the public Quran.com v4 API, so readers keep their tafsir and translations either way.
 *
 * Only read endpoints the site uses are allowed (see ALLOWED). Two more services, granted to the
 * site's account on 2026-12-11, use their own tokens so that a problem with one never affects
 * the others: Search (GET /qf/search?query=…, scope "search") and Qira'at (GET /qf/qiraat/…, scope
 * "qiraat.read"); these have no public fallback. QuranReflect reflections (GET /qf/quran-reflect/v1/posts/feed)
 * are served by the gateway's /quran-reflect/ path, not the Content API, with the "post.read" scope
 * (granted 2026-12-18); they have no public fallback either.
 *
 * GET /qf/ayah-counts answers what the page asks for under every 30 ayahs in one request instead of
 * four: every request that reaches this Worker counts towards the free plan's 100,000 a day, cached
 * or not, while the requests the Worker makes itself do not.
 */
import { appToken, refuseToken, type Service, type TokenEnv } from "./qf-tokens";

export type QfEnv = TokenEnv;

const API = "https://apis.quran.foundation/content/api/v4";
const PUBLIC_API = "https://api.quran.com/api/v4";
const SEARCH_API = "https://apis.quran.foundation/search";
const REFLECT_API = "https://apis.quran.foundation/quran-reflect";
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
  /^qiraat\/matrix\/(by_verse\/\d{1,3}:\d{1,3}|count_within_range)$/,
  /^search$/,
];

const serviceOf = (path: string): Service =>
  path === "search"
    ? "search"
    : path.startsWith("qiraat/")
      ? "qiraat"
      : path.startsWith("quran-reflect/")
        ? "reflect"
        : "content";

export const isQfRoute = (path: string) => path.startsWith("/qf/");

/** Search words: letters (any script), marks, digits and spaces, up to 100 characters. */
const SEARCH_WORDS = /^[\p{L}\p{M}\p{N}\s'’-]{1,100}$/u;
const SEARCH_PARAMS = new Set([
  "mode",
  "get_text",
  "highlight",
  "versesResultsNumber",
  "navigationalResultsNumber",
  "translation_ids",
  "filter_translations",
  "exact_matches_only",
  "indexes",
  "page",
  "size",
]);

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

const AYAH_COUNTS = "/qf/ayah-counts";
/** The service counts a range of at most 30 ayahs of one surah. */
const MAX_RANGE = 30;

interface ReflectPost {
  verified?: boolean;
  languageId?: number;
  author?: { verified?: boolean };
  references?: { chapterId: number; from: number; to?: number }[];
}

/**
 * GET /qf/ayah-counts?surah=2&from=1&to=30&lang=ar → {answers, hadith, qiraat, reflections}: which
 * ayahs have questions, hadith, readings and reflections. Each part is read (and kept at the edge)
 * like the address of its own it replaces; a part that cannot be read is null, and then the whole
 * answer is a 502, which no cache keeps (the page still shows the parts that came).
 */
async function ayahCounts(url: URL, env: QfEnv, ctx: ExecutionContext): Promise<Response> {
  const num = (k: string) =>
    /^\d{1,3}$/.test(url.searchParams.get(k) ?? "") ? Number(url.searchParams.get(k)) : 0;
  const [surah, from, to] = [num("surah"), num("from"), num("to")];
  const lang = url.searchParams.get("lang") === "ar" ? "ar" : "en";
  if (surah < 1 || surah > 114 || from < 1 || to < from || to - from >= MAX_RANGE)
    return json({ error: "range needed" }, 400);
  const range = `from=${surah}:${from}&to=${surah}:${to}`;
  const part = async <T>(path: string): Promise<T | null> => {
    try {
      const res = await handleQf(new Request(`https://kunuzalmihrab.com/qf/${path}`), env, ctx);
      return res.ok ? ((await res.json()) as T) : null;
    } catch {
      return null;
    }
  };
  const [answers, hadith, qiraat, feed] = await Promise.all([
    part<unknown>(`answers/count_within_range?${range}&language=${lang}`),
    part<unknown>(`hadith_references/count_within_range?${range}`),
    part<unknown>(`qiraat/matrix/count_within_range?${range}`),
    part<{ data?: ReflectPost[]; pages?: number }>(
      // QuranReflect language ids (not the Content API's): Arabic 1, English 2.
      `quran-reflect/v1/posts/feed?tab=popular&languages=${lang === "ar" ? 1 : 2}&limit=10&filter[verifiedOnly]=true` +
        `&filter[references][0][chapterId]=${surah}&filter[references][0][from]=${from}&filter[references][0][to]=${to}`,
    ),
  ]);
  // Only what the page needs to place the buttons: not the posts' text.
  const reflections = feed && {
    pages: feed.pages ?? 0,
    data: (feed.data ?? []).map((p) => ({
      verified: p.verified === true || p.author?.verified === true,
      languageId: p.languageId,
      references: (p.references ?? []).map((r) => ({ chapterId: r.chapterId, from: r.from, to: r.to })),
    })),
  };
  const body = { answers, hadith, qiraat, reflections };
  if (!answers || !hadith || !qiraat || !reflections) return json(body, 502);
  return new Response(JSON.stringify(body), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=86400",
      "x-robots-tag": "noindex",
    },
  });
}

export async function handleQf(request: Request, env: QfEnv, ctx: ExecutionContext): Promise<Response> {
  if (request.method !== "GET") return json({ error: "method not allowed" }, 405);
  const url = new URL(request.url);
  if (url.pathname === AYAH_COUNTS) return ayahCounts(url, env, ctx);
  const path = url.pathname.slice("/qf/".length);
  if (!ALLOWED.some((r) => r.test(path))) return json({ error: "not found" }, 404);
  const service = serviceOf(path);
  // Keep only simple query parameters (search words may be in any script).
  const query = new URLSearchParams();
  for (const [k, v] of url.searchParams) {
    if (service === "search") {
      if (k === "query") {
        const words = v.normalize("NFC").replace(/\s+/g, " ").trim();
        if (SEARCH_WORDS.test(words)) query.set("query", words);
      } else if (SEARCH_PARAMS.has(k) && /^[\w,]{0,60}$/.test(v)) query.set(k, v);
      continue;
    }
    const key =
      /^[A-Za-z_]{1,30}$/.test(k) || /^filter\[[A-Za-z]{1,30}\](\[\d\]\[[A-Za-z]{1,20}\])?$/.test(k);
    if (key && /^[\w,.:-]{0,200}$/.test(v)) query.set(k, v);
  }
  if (service === "search" && !query.get("query")) return json({ error: "query needed" }, 400);
  const qs = query.toString();
  const cacheKey = new Request(`https://kunuzalmihrab.com/qf/${path}${qs ? `?${qs}` : ""}`);
  const cache = (caches as unknown as { default: Cache }).default;
  const hit = await cache.match(cacheKey);
  if (hit) return hit;

  let upstream: Response | null = null;
  let source = "qf";
  let qfStatus = 0;
  const access = await appToken(env, ctx, service);
  if (access) {
    const target =
      service === "search"
        ? `${SEARCH_API}/api/v1/search?${qs}`
        : service === "reflect"
          ? `${REFLECT_API}/${path.slice("quran-reflect/".length)}${qs ? `?${qs}` : ""}`
          : `${API}/${path}${qs ? `?${qs}` : ""}`;
    const headers = { "x-auth-token": access, "x-client-id": env.QF_CLIENT_ID!, accept: "application/json" };
    upstream = await fetch(target, { headers }).catch(() => null);
    // The search service is also served under /search/v1 (the path the official SDK uses).
    if (service === "search" && upstream?.status === 404)
      upstream = await fetch(`${SEARCH_API}/v1/search?${qs}`, { headers }).catch(() => null);
    if (upstream?.status === 401) refuseToken(env, ctx, service, access);
    qfStatus = upstream?.status ?? 0;
  }
  // Search, Qira'at and reflections have no public copy: answer with what Quran Foundation said.
  if (service !== "content" && (!upstream || !upstream.ok))
    return json(
      { error: qfStatus === 404 ? "not found" : "unavailable", qf: qfStatus },
      qfStatus === 404 ? 404 : 502,
    );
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
      // Search engines read this to draw the page (robots.txt); it is data, not a page of its own.
      "x-robots-tag": "noindex",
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
