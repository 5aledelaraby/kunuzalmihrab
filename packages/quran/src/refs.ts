export interface VerseRef {
  surah: number;
  ayah: number;
}

export interface VerseRange {
  surah: number;
  from: number;
  to: number;
}

export type RefResult<T> = { ok: true; value: T } | { ok: false; error: string };

const REF_RE = /^\s*(\d{1,3})\s*[:：]\s*(\d{1,3})(?:\s*-\s*(\d{1,3}))?\s*$/;

/**
 * Parse "2:255" or "2:255-257" and validate it against verse counts
 * (index 0 = surah 1). Counts must come from the imported dataset.
 */
export function parseVerseRange(input: string, verseCounts: readonly number[]): RefResult<VerseRange> {
  const m = REF_RE.exec(input);
  if (!m) return { ok: false, error: `Invalid verse reference "${input}"` };
  const surah = Number(m[1]);
  const from = Number(m[2]);
  const to = m[3] === undefined ? from : Number(m[3]);
  const count = verseCounts[surah - 1];
  if (count === undefined || surah < 1) return { ok: false, error: `Surah ${surah} does not exist` };
  if (from < 1 || from > count)
    return { ok: false, error: `Surah ${surah} has ${count} verses; ${from} is out of range` };
  if (to < from || to > count) return { ok: false, error: `Invalid range ${from}-${to} for surah ${surah}` };
  return { ok: true, value: { surah, from, to } };
}

export function parseVerseRef(input: string, verseCounts: readonly number[]): RefResult<VerseRef> {
  const r = parseVerseRange(input, verseCounts);
  if (!r.ok) return r;
  if (r.value.from !== r.value.to)
    return { ok: false, error: `Expected a single verse, got a range "${input}"` };
  return { ok: true, value: { surah: r.value.surah, ayah: r.value.from } };
}

export const verseKey = (ref: VerseRef) => `${ref.surah}:${ref.ayah}`;

/** Anchor id used on reading pages, e.g. "v2-255". */
export const verseAnchor = (ref: VerseRef) => `v${ref.surah}-${ref.ayah}`;
