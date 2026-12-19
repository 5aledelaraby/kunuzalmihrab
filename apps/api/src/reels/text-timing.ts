import { ReelsError } from "./errors";

/** Words of an ayah as the timing data counts them. Stray spaces in the dataset are ignored; letters and marks are never touched. */
export const canonicalWords = (text: string): string[] => text.split(/\s+/).filter(Boolean);
export const canonicalText = (text: string): string => canonicalWords(text).join(" ");

export async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** The text a template drew must be identical to the canonical text, letter for letter. */
export async function verifyDrawnText(
  canonical: string,
  drawn: string,
): Promise<{ ok: boolean; expected: string; actual: string }> {
  const expected = await sha256Hex(canonicalText(canonical));
  const actual = await sha256Hex(canonicalText(drawn));
  return { ok: expected === actual, expected, actual };
}

/** One entry of a provider's chapter-recitation timestamps (Quran Foundation shape). Times in milliseconds. */
export interface ProviderVerseTiming {
  verse_key: string;
  timestamp_from: number;
  timestamp_to: number;
  segments: [number, number, number][]; // [wordIndex (1-based), fromMs, toMs]
}

export interface TimedWord {
  text: string;
  from: number; // seconds on the video timeline
  to: number;
}
export interface TimedAyah {
  key: string;
  text: string;
  start: number;
  end: number;
  words: TimedWord[];
}

export interface TimelineResult {
  ayat: TimedAyah[];
  warnings: string[];
}

/**
 * Builds the on-screen timeline from canonical text and provider word segments.
 * It stops (throws) when the sync cannot be established: missing timing, word count different from the text,
 * out-of-order or empty segments. It never guesses or aligns words itself.
 */
export function buildTimeline(
  ayat: { key: string; text: string }[],
  timings: ProviderVerseTiming[],
  offsetSec: number,
): TimelineResult {
  const out: TimedAyah[] = [];
  const warnings: string[] = [];
  for (const a of ayat) {
    const t = timings.find((x) => x.verse_key === a.key);
    if (!t) throw new ReelsError("TIMING_MISSING", `${a.key}: no timing from the provider`);
    const words = canonicalWords(a.text);
    if (t.segments.length !== words.length)
      throw new ReelsError(
        "TIMING_WORD_COUNT",
        `${a.key}: ${words.length} words in the text but ${t.segments.length} timing segments`,
      );
    let prevFrom = -1;
    const timed = t.segments.map(([index, from, to], k): TimedWord => {
      if (index !== k + 1)
        throw new ReelsError("TIMING_INVALID", `${a.key}: segment ${k + 1} has word index ${index}`);
      if (!(to > from) || from < 0)
        throw new ReelsError("TIMING_INVALID", `${a.key}: segment ${index} has an empty or negative range`);
      if (from < prevFrom) throw new ReelsError("TIMING_INVALID", `${a.key}: segments are out of order`);
      prevFrom = from;
      const prev = k > 0 ? t.segments[k - 1] : undefined;
      if (prev && from - prev[2] > 500)
        warnings.push(`${a.key}: gap of ${from - prev[2]} ms before word ${index}`);
      return { text: words[k] ?? "", from: offsetSec + from / 1000, to: offsetSec + to / 1000 };
    });
    const first = timed[0];
    const last = timed[timed.length - 1];
    if (!first || !last) throw new ReelsError("TIMING_INVALID", `${a.key}: no words`);
    const prevAyah = out[out.length - 1];
    if (prevAyah && first.from < prevAyah.start)
      throw new ReelsError("TIMING_INVALID", `${a.key}: starts before the previous ayah`);
    out.push({ key: a.key, text: words.join(" "), start: first.from, end: last.to, words: timed });
  }
  return { ayat: out, warnings };
}

/** A clip must start at the first word of an ayah and end at the last word of an ayah (whole ayat only). */
export function clipBounds(timeline: TimedAyah[]): { from: number; to: number } {
  const first = timeline[0];
  const last = timeline[timeline.length - 1];
  if (!first || !last) throw new ReelsError("TIMING_MISSING", "empty timeline");
  return { from: first.start, to: last.end };
}
