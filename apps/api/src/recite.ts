/**
 * POST /recite — speech to text for the memorization page's «سمّع بصوتك» (owner request
 * 2026-12-12). The page records the reader, converts the recording to 16 kHz mono WAV in the
 * browser, and sends it here; Cloudflare Workers AI (Whisper large v3 turbo) returns the text, which
 * the page compares with the ayah word by word. Each recognized word comes with its time in the
 * recording ([word, start, end] in seconds), so the page can play the reader's own voice at a
 * mistake and follow a live recitation sent in short parts. Nothing is stored. Only the site's own
 * pages may call it (Origin check), recordings are capped in size, and each Worker instance spaces
 * calls from one address (generous enough for a class reciting on one network). Workers AI's free
 * daily allowance is the hard ceiling: past it the answer is "quota" (the page says so and keeps
 * the recitation) instead of costing anything.
 */
export interface ReciteEnv {
  AI?: { run(model: string, input: Record<string, unknown>): Promise<unknown> };
  /** Workers rate-limiting binding (production): the same ceiling across all Worker instances. */
  RECITE_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> };
}

export const RECITE_MODEL = "@cf/openai/whisper-large-v3-turbo";
/** About two and a half minutes of 16 kHz mono 16-bit audio. */
export const MAX_BYTES = 5 * 1024 * 1024;
const ORIGINS = new Set([
  "https://kunuzalmihrab.com",
  "http://localhost:4321",
  "http://127.0.0.1:4321",
  "http://localhost:8787",
]);
/**
 * What speech recognition sometimes "hears" in silence or noise (phrases from subtitled videos),
 * never Quran: such segments are dropped.
 */
const NOT_SPEECH = [
  /اشترك(وا)? في القناة/,
  /شكرا? (لكم )?(على|ل)ل?مشاهدة/,
  /لا تنس(وا|ى)? الاشتراك/,
  /ترجمة نانسي|نانسي قنقر/,
  /subscribe|thanks? (you )?for watching/i,
];
/**
 * The search by voice in the site's lists (apps/website/src/scripts/voice-search.ts) sends a few
 * seconds from an iPhone, in the page's language; everything else is recitation, in Arabic.
 */
const LANGUAGES = new Set("ar bn en es fa fr id it ms nl pt ru sq sw th tr ur vi zh".split(" "));
const WINDOW_MS = 60_000;
const PER_WINDOW = 120;
const recent = new Map<string, number[]>();

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

function base64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function limited(ip: string, now: number): boolean {
  const list = (recent.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= PER_WINDOW) {
    recent.set(ip, list);
    return true;
  }
  list.push(now);
  recent.set(ip, list);
  if (recent.size > 5000) recent.clear();
  return false;
}

/** Workers AI refuses for the rest of the day (UTC): its free daily allocation is used up. */
const outOfAllowance = (err: unknown) => /\b3036\b|daily free allocation/i.test(String(err));

export async function handleRecite(request: Request, env: ReciteEnv, now = Date.now()): Promise<Response> {
  if (request.method !== "POST") return json({ error: "method not allowed" }, 405);
  const origin = request.headers.get("origin");
  if (origin && !ORIGINS.has(origin)) return json({ error: "forbidden" }, 403);
  if (!(request.headers.get("content-type") ?? "").startsWith("audio/wav"))
    return json({ error: "send audio/wav" }, 415);
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BYTES) return json({ error: "too long" }, 413);
  if (!env.AI) return json({ error: "unavailable" }, 503);
  const ip = request.headers.get("cf-connecting-ip") ?? "local";
  if (limited(ip, now)) return json({ error: "slow down" }, 429);
  if (env.RECITE_LIMITER && !(await env.RECITE_LIMITER.limit({ key: ip })).success)
    return json({ error: "slow down" }, 429);
  const audio = await request.arrayBuffer();
  if (audio.byteLength > MAX_BYTES) return json({ error: "too long" }, 413);
  if (audio.byteLength < 8_000) return json({ error: "too short" }, 400);
  const b64 = base64(audio);
  const asked = new URL(request.url).searchParams.get("lang") ?? "";
  const language = LANGUAGES.has(asked) ? asked : "ar";
  try {
    let out: unknown;
    try {
      out = await env.AI.run(RECITE_MODEL, {
        audio: b64,
        language,
        task: "transcribe",
        vad_filter: true,
      });
    } catch (err) {
      if (outOfAllowance(err)) throw err;
      out = await env.AI.run(RECITE_MODEL, {
        audio: { body: b64, contentType: "audio/wav" },
        language,
        task: "transcribe",
        vad_filter: true,
      });
    }
    const r = out as {
      text?: string;
      segments?: {
        start?: number;
        end?: number;
        text?: string;
        no_speech_prob?: number;
        avg_logprob?: number;
        words?: { word?: string; start?: number; end?: number }[];
      }[];
    };
    const all = Array.isArray(r.segments) ? r.segments : [];
    // Segments that are most likely silence, or a known phrase heard in noise, are left out.
    const seg = all.filter(
      (s) =>
        !NOT_SPEECH.some((rx) => rx.test(s.text ?? "")) &&
        !((s.no_speech_prob ?? 0) > 0.6 && (s.avg_logprob ?? 0) < -0.8),
    );
    const whole = typeof r.text === "string" ? r.text : "";
    const text = (
      all.some((s) => typeof s.text === "string")
        ? seg.map((s) => (s.text ?? "").trim()).join(" ")
        : NOT_SPEECH.some((rx) => rx.test(whole))
          ? ""
          : whole
    )
      .trim()
      .slice(0, 4000);
    const start = seg.length ? Number(seg[0]?.start ?? 0) : 0;
    const end = seg.length ? Number(seg[seg.length - 1]?.end ?? 0) : 0;
    const round = (x: unknown) => Math.round((Number(x) || 0) * 100) / 100;
    const words: [string, number, number][] = [];
    for (const s of seg)
      for (const w of Array.isArray(s.words) ? s.words : []) {
        const word = typeof w.word === "string" ? w.word.trim() : "";
        if (word && words.length < 1500) words.push([word.slice(0, 40), round(w.start), round(w.end)]);
      }
    return json({ text, speech: Math.max(0, end - start), words });
  } catch (err) {
    console.error(JSON.stringify({ level: "error", route: "recite", error: String(err).slice(0, 300) }));
    return json({ error: outOfAllowance(err) ? "quota" : "busy" }, 503);
  }
}
