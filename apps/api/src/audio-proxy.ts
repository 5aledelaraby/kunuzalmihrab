/**
 * Audio helpers served by the site Worker (src/site.ts), next to the static site:
 *
 *   GET /audio-timing/{recitationId}/{surah}.json
 *     When each ayah starts and ends in that recitation's surah file, from MP3Quran's
 *     ayat_timing API. The reading page uses it to highlight and scroll along with the audio.
 *   GET /audio-timing/reads.json
 *     The catalogue recitations that have ayah timing (the reciter picker marks them).
 *   GET /offline-audio/{recitationId}/{surah}.mp3
 *     The surah file, fetched from MP3Quran and served from this origin so the browser can
 *     save it for listening offline (the site's service worker keeps it).
 *
 * Only recitations listed in the site's own audio catalogue (/data/catalog.json) are served,
 * and only from https://*.mp3quran.net, so neither route can be used to fetch anything else.
 * Recitations the site hosts itself (server https://<this site>/audio/<folder>/) are read from the
 * static files instead: the surah file /audio/<folder>/NNN.mp3 and its timing NNN.json next to it.
 */

export interface CatalogRecitation {
  id: number;
  server: string;
  surahs: number[];
}
export interface TimedAyah {
  ayah: number;
  /** Milliseconds from the start of the surah file. */
  start: number;
  end: number;
}
type Fetcher = (input: Request | string, init?: RequestInit) => Promise<Response>;
interface Env {
  ASSETS: { fetch: (r: Request) => Promise<Response> };
}

export const TIMING_READS_URL = "https://mp3quran.net/api/v3/ayat_timing/reads";
const TIMING_URL = "https://mp3quran.net/api/v3/ayat_timing";
const DAY = 86_400;

const TIMING_PATH = /^\/audio-timing\/(\d{1,7})\/(\d{1,3})\.json$/;
const AUDIO_PATH = /^\/offline-audio\/(\d{1,7})\/(\d{1,3})\.mp3$/;

const READS_PATH = "/audio-timing/reads.json";

export const isAudioRoute = (pathname: string) =>
  pathname === READS_PATH || TIMING_PATH.test(pathname) || AUDIO_PATH.test(pathname);

const json = (body: unknown, status = 200, maxAge = DAY) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": status === 200 ? `public, max-age=${maxAge}` : "no-store",
    },
  });

const notFound = (detail: string) => json({ title: "Not found", status: 404, detail }, 404);

function surahFileUrl(server: string, surah: number): string | null {
  let u: URL;
  try {
    u = new URL(server);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || !(u.hostname === "mp3quran.net" || u.hostname.endsWith(".mp3quran.net")))
    return null;
  const base = u.href.endsWith("/") ? u.href : `${u.href}/`;
  return `${base}${String(surah).padStart(3, "0")}.mp3`;
}

/** "/audio/<folder>/" when the recitation is hosted by this site itself, else null. */
export function hostedFolder(server: string, requestUrl: string): string | null {
  let u: URL;
  try {
    u = new URL(server);
  } catch {
    return null;
  }
  if (u.origin !== new URL(requestUrl).origin && u.hostname !== "kunuzalmihrab.com") return null;
  return /^\/audio\/[a-z0-9-]{1,40}\/$/.test(u.pathname) ? u.pathname : null;
}

const pad3 = (n: number) => String(n).padStart(3, "0");

/** Timing kept next to a hosted surah file (written by scripts/align-timing.py). */
async function hostedTiming(
  env: Env,
  request: Request,
  folder: string,
  surah: number,
): Promise<TimedAyah[] | null> {
  const res = await env.ASSETS.fetch(new Request(new URL(`${folder}${pad3(surah)}.json`, request.url)));
  if (!res.ok) return null;
  const raw = (await res.json()) as unknown;
  if (!Array.isArray(raw)) return null;
  const ayahs = (raw as Partial<TimedAyah>[]).filter(
    (x): x is TimedAyah =>
      Number.isInteger(x.ayah) &&
      (x.ayah as number) >= 1 &&
      typeof x.start === "number" &&
      typeof x.end === "number" &&
      x.end > x.start,
  );
  return ayahs.length > 0 ? ayahs.sort((a, b) => a.start - b.start) : null;
}

const sameFolder = (a: string, b: string) => a.replace(/\/+$/, "") === b.replace(/\/+$/, "");

async function catalogRecitations(env: Env, request: Request): Promise<CatalogRecitation[]> {
  const res = await env.ASSETS.fetch(new Request(new URL("/data/catalog.json", request.url)));
  if (!res.ok) return [];
  return ((await res.json()) as { recitations?: CatalogRecitation[] }).recitations ?? [];
}

async function timingReads(upstream: Fetcher): Promise<{ id: number; folder: string }[]> {
  const res = await upstream(TIMING_READS_URL, {
    cf: { cacheEverything: true, cacheTtl: DAY },
  } as RequestInit);
  if (!res.ok) throw new Error(`timing reads: HTTP ${res.status}`);
  const reads = (await res.json()) as { id?: unknown; folder_url?: unknown }[];
  return reads.flatMap((r) =>
    typeof r.id === "number" && typeof r.folder_url === "string" ? [{ id: r.id, folder: r.folder_url }] : [],
  );
}

async function catalogRecitation(
  env: Env,
  request: Request,
  id: number,
  surah: number,
): Promise<CatalogRecitation | null> {
  if (surah < 1 || surah > 114) return null;
  const res = await env.ASSETS.fetch(new Request(new URL("/data/catalog.json", request.url)));
  if (!res.ok) return null;
  const catalog = (await res.json()) as { recitations?: CatalogRecitation[] };
  const rec = catalog.recitations?.find((r) => r.id === id);
  return rec && rec.surahs.includes(surah) ? rec : null;
}

/** MP3Quran timing for one surah, normalised and checked. Null when this recitation has none. */
export async function fetchTiming(
  rec: CatalogRecitation,
  surah: number,
  upstream: Fetcher,
): Promise<TimedAyah[] | null> {
  const cache = { cf: { cacheEverything: true, cacheTtl: DAY } } as RequestInit;
  const read = (await timingReads(upstream)).find((r) => sameFolder(r.folder, rec.server));
  if (!read) return null;
  const res = await upstream(`${TIMING_URL}?surah=${surah}&read=${String(read.id)}`, cache);
  if (!res.ok) throw new Error(`timing: HTTP ${res.status}`);
  const raw = (await res.json()) as { ayah?: unknown; start_time?: unknown; end_time?: unknown }[];
  if (!Array.isArray(raw)) return null;
  const ayahs = raw
    .filter(
      (x): x is { ayah: number; start_time: number; end_time: number } =>
        Number.isInteger(x.ayah) &&
        (x.ayah as number) >= 1 &&
        typeof x.start_time === "number" &&
        typeof x.end_time === "number" &&
        x.end_time > x.start_time,
    )
    .map((x) => ({ ayah: x.ayah, start: x.start_time, end: x.end_time }))
    .sort((a, b) => a.start - b.start);
  return ayahs.length > 0 ? ayahs : null;
}

export async function handleAudioRoute(
  request: Request,
  env: Env,
  upstream: Fetcher = fetch,
): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (pathname === READS_PATH) {
    try {
      const [recs, reads] = await Promise.all([catalogRecitations(env, request), timingReads(upstream)]);
      // Quran.com recitations (ids from 900000, src/qf-proxy.ts) always come with timing.
      const ids = recs
        .filter((r) => r.id >= 900_000 || reads.some((x) => sameFolder(x.folder, r.server)))
        .map((r) => r.id);
      // Hosted recitations count once their first surah has timing.
      for (const r of recs) {
        const folder = hostedFolder(r.server, request.url);
        const first = r.surahs[0];
        if (folder && first && (await hostedTiming(env, request, folder, first))) ids.push(r.id);
      }
      return json({ recitations: ids }, 200, 3600); // an hour: a newly timed recitation shows up soon
    } catch (err) {
      console.error(JSON.stringify({ level: "error", route: "audio-timing-reads", error: String(err) }));
      return json({ title: "Timing unavailable", status: 502 }, 502);
    }
  }
  const timing = TIMING_PATH.exec(pathname);
  const audio = timing ? null : AUDIO_PATH.exec(pathname);
  const m = timing ?? audio;
  if (!m) return notFound("Unknown audio route");
  const id = Number(m[1]);
  const surah = Number(m[2]);
  const rec = await catalogRecitation(env, request, id, surah);
  if (!rec) return notFound("No such recitation or surah");

  const hosted = hostedFolder(rec.server, request.url);
  if (hosted) {
    if (timing) {
      const ayahs = await hostedTiming(env, request, hosted, surah);
      if (!ayahs) return notFound("No ayah timing for this recitation");
      return json({ recitation: id, surah, ayahs }, 200, DAY);
    }
    const res = await env.ASSETS.fetch(new Request(new URL(`${hosted}${pad3(surah)}.mp3`, request.url)));
    if (!res.ok || !res.body) return notFound("No such surah file");
    const headers = new Headers({
      "content-type": "audio/mpeg",
      "cache-control": `public, max-age=${7 * DAY}`,
    });
    const length = res.headers.get("content-length");
    if (length) headers.set("content-length", length);
    return new Response(res.body, { status: 200, headers });
  }

  if (timing) {
    try {
      const ayahs = await fetchTiming(rec, surah, upstream);
      if (!ayahs) return notFound("No ayah timing for this recitation");
      return json({ recitation: id, surah, ayahs }, 200, 7 * DAY);
    } catch (err) {
      console.error(JSON.stringify({ level: "error", route: "audio-timing", id, surah, error: String(err) }));
      return json({ title: "Timing unavailable", status: 502 }, 502);
    }
  }

  const file = surahFileUrl(rec.server, surah);
  if (!file) return notFound("Audio server not allowed");
  const res = await upstream(file, { cf: { cacheEverything: true, cacheTtl: 7 * DAY } } as RequestInit);
  if (!res.ok || !res.body) return json({ title: "Audio unavailable", status: 502 }, 502);
  const headers = new Headers({
    "content-type": "audio/mpeg",
    "cache-control": `public, max-age=${7 * DAY}`,
  });
  const length = res.headers.get("content-length");
  if (length) headers.set("content-length", length);
  return new Response(res.body, { status: 200, headers });
}
