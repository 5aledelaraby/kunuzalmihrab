/**
 * Comparing what was recited (heard by speech recognition) or typed with the ayah's words.
 * The ayah is in the Uthmani script and recognition writes modern spelling, so both are reduced to
 * plain letters and compared leniently (one letter off in longer words); two heard words may make
 * one ayah word («يا أيها» = «يَـٰٓأَيُّهَا») and the other way round. Words are aligned in order;
 * an unmatched run of ayah words is "wrong" when something else was said in its place and
 * "missing" when nothing was.
 */
export type WordState = "ok" | "wrong" | "missing";

/** Letters only: marks and vowels dropped, hamza forms, alif maqsura and ta marbuta unified. */
export const plainWord = (w: string) =>
  w
    .replace(/ٰ/g, "ا")
    .replace(/[ؐ-ًؚ-ٟۖ-ۭـ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^ء-ي]/g, "");

/**
 * The word's frame: its first letter, then the rest without long vowels and hamza, which the
 * Uthmani script and modern spelling write differently (ٱلصَّلَوٰة / الصلاة، ذَٰلِكَ / ذلك).
 * Any other letter that differs is a real difference (تعلمون / يعلمون).
 */
const frame = (w: string) => w.slice(0, 1) + w.slice(1).replace(/[اويءى]/g, "");
export function sameWord(heard: string, word: string): boolean {
  const a = plainWord(heard);
  const b = plainWord(word);
  if (!a || !b) return false;
  return a === b || (frame(a) === frame(b) && frame(b).length >= 2);
}

/** Indexes of the tokens that are words (waqf signs and other marks are not). */
export const wordIndexes = (tokens: string[]) =>
  tokens.map((t, i) => (plainWord(t) ? i : -1)).filter((i) => i >= 0);

export interface Alignment {
  /** One state per ayah word (only real words, see wordIndexes). */
  states: WordState[];
  /** Heard words that matched nothing. */
  extra: string[];
}

export function align(heard: string[], words: string[]): Alignment {
  const n = heard.length;
  const m = words.length;
  // best[i][j]: most ayah words matched using heard[i..] and words[j..]
  const best = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  const join = (a?: string, b?: string) => (a ?? "") + (b ?? "");
  for (let i = n; i >= 0; i--)
    for (let j = m; j >= 0; j--) {
      if (i === n || j === m) {
        best[i]![j] = 0;
        continue;
      }
      let v = Math.max(best[i + 1]![j]!, best[i]![j + 1]!);
      if (sameWord(heard[i]!, words[j]!)) v = Math.max(v, 1 + best[i + 1]![j + 1]!);
      if (i + 1 < n && sameWord(join(heard[i], heard[i + 1]), words[j]!))
        v = Math.max(v, 1 + best[i + 2]![j + 1]!);
      if (j + 1 < m && sameWord(heard[i]!, join(words[j], words[j + 1])))
        v = Math.max(v, 2 + best[i + 1]![j + 2]!);
      best[i]![j] = v;
    }
  const states = new Array<WordState>(m).fill("missing");
  const usedHeard = new Array<boolean>(n).fill(false);
  // For each matched ayah word, the heard words it used: [start, end).
  const startH = new Array<number>(m).fill(-1);
  const endH = new Array<number>(m).fill(-1);
  const take = (j0: number, count: number, h0: number, hn: number) => {
    for (let x = j0; x < j0 + count; x++) {
      states[x] = "ok";
      startH[x] = h0;
      endH[x] = h0 + hn;
    }
    for (let h = h0; h < h0 + hn; h++) usedHeard[h] = true;
  };
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    const here = best[i]![j]!;
    if (sameWord(heard[i]!, words[j]!) && here === 1 + best[i + 1]![j + 1]!) {
      take(j, 1, i, 1);
      i++;
      j++;
    } else if (
      i + 1 < n &&
      sameWord(join(heard[i], heard[i + 1]), words[j]!) &&
      here === 1 + best[i + 2]![j + 1]!
    ) {
      take(j, 1, i, 2);
      i += 2;
      j++;
    } else if (
      j + 1 < m &&
      sameWord(heard[i]!, join(words[j], words[j + 1])) &&
      here === 2 + best[i + 1]![j + 2]!
    ) {
      take(j, 2, i, 1);
      i++;
      j += 2;
    } else if (best[i + 1]![j]! >= best[i]![j + 1]!) i++;
    else j++;
  }
  // A run of unmatched ayah words is "wrong" when unmatched heard words sit in its place.
  let k = 0;
  while (k < m) {
    if (states[k] === "ok") {
      k++;
      continue;
    }
    let e = k;
    while (e < m && states[e] !== "ok") e++;
    const from = k > 0 ? endH[k - 1]! : 0;
    const to = e < m ? startH[e]! : n;
    let said = false;
    for (let h = Math.max(0, from); h < Math.min(to, n); h++) if (!usedHeard[h]) said = true;
    if (said) for (let x = k; x < e; x++) states[x] = "wrong";
    k = e;
  }
  return { states, extra: heard.filter((_, h) => !usedHeard[h]) };
}

/** Splits recognized or typed text into words (punctuation dropped). */
export const toWords = (text: string) =>
  text
    .replace(/[.,،؛;:!?؟"«»()[\]{}…\-–—]/g, " ")
    .split(/\s+/)
    .filter((w) => plainWord(w));
