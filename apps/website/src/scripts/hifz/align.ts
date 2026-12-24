/**
 * Comparing what was recited (heard by speech recognition) or typed with the ayah's words.
 * The ayah is in the Uthmani script and recognition writes modern spelling, so both are reduced to
 * plain letters and compared leniently (long vowels and hamza aside); two heard words may make one
 * ayah word («يا أيها» = «يَـٰٓأَيُّهَا») and the other way round. Words are aligned in order;
 * an unmatched run of ayah words is "wrong" when something else was said in its place and
 * "missing" when nothing was.
 *
 * Live recitation aligns with an open end: ayah words after the last one reached are "pending",
 * and skipping ayah words costs a little, so the reader's place is kept unless the words heard
 * clearly continue further on (a skipped ayah).
 */
export type WordState = "ok" | "wrong" | "missing" | "pending";

/** Letters only: marks and vowels dropped, hamza forms, alif maqsura and ta marbuta unified. */
export const plainWord = (w: string) =>
  w
    .replace(/\u0670/g, "\u0627")
    .replace(/[\u0610-\u061A\u064B-\u065F\u06D6-\u06ED\u0640]/g, "")
    .replace(/[\u0623\u0625\u0622\u0671]/g, "\u0627")
    // Uthmani «ءَا» is modern «آ» (ءَامَنُوا۟ / آمنوا).
    .replace(/\u0621\u0627/g, "\u0627")
    .replace(/\u0624/g, "\u0648")
    .replace(/\u0626/g, "\u064A")
    .replace(/\u0649/g, "\u064A")
    .replace(/\u0629/g, "\u0647")
    .replace(/[^\u0621-\u064A]/g, "");

/**
 * The word's frame: its first letter, then the rest without long vowels and hamza, which the
 * Uthmani script and modern spelling write differently (ٱلصَّلَوٰة / الصلاة، ذَٰلِكَ / ذلك).
 * Any other letter that differs is a real difference (تعلمون / يعلمون).
 */
export const frame = (p: string) =>
  p.slice(0, 1) + p.slice(1).replace(/[\u0627\u0648\u064A\u0621\u0649]/g, "");

/**
 * Letters that speech recognition often confuses, as can a reader's pronunciation (ق/ك، ص/س، ض/د،
 * ط/ت، ح/ه، ع/ا، ذ، ظ، ث، غ): matched as one sound. This page checks memorization (a missing or
 * different word), not pronunciation, which stays with the teacher.
 */
const SOUND: Record<string, string> = {
  "\u0642": "\u0643",
  "\u0635": "\u0633",
  "\u062B": "\u0633",
  "\u0636": "\u062F",
  "\u0638": "\u0632",
  "\u0630": "\u0632",
  "\u0637": "\u062A",
  "\u062D": "\u0647",
  "\u0639": "\u0627",
  "\u063A": "\u062E",
};
const sound = (f: string) =>
  f.replace(/[\u0642\u0635\u062B\u0636\u0638\u0630\u0637\u062D\u0639\u063A]/g, (c) => SOUND[c]!);

/**
 * Spellings that differ between the Uthmani script and modern writing, for the same word:
 * ٱلَّيْلِ / الليل، شَيْـًٔا / شيئا، رَءَا / رأى، جَآءُو / جاءوا.
 */
const spelling = (p: string) =>
  p
    .replace(
      /^([\u0648\u0641\u0628]*\u0627)\u0644\u0644(\u064A\u0644|\u0627\u062A\u064A|\u0627\u064A|\u0630\u0627\u0646|\u0630\u064A\u0646)/,
      "$1\u0644$2",
    )
    .replace(/\u064A\u064A/g, "\u064A")
    .replace(/\u0648\u0648/g, "\u0648")
    .replace(/(..)\u0648\u0627$/, "$1\u0648")
    .replace(/(.)\u0627\u064A$/, "$1\u0627");

interface Norm {
  p: string;
  f: string;
  s: string;
  /** One spelling for both scripts. */
  o: string;
}
/** The word's skeleton as heard: its frame with letters often confused taken as one sound. */
export const skeleton = (p: string) => frame(sound(p));
const norm = (p: string): Norm => ({ p, f: frame(p), s: skeleton(p), o: spelling(p) });
const same = (a: Norm, b: Norm) =>
  !!a.p && !!b.p && (a.p === b.p || a.o === b.o || (b.f.length >= 2 && (a.f === b.f || a.s === b.s)));

/** The word's beginning has been said («يا» of «يَـٰٓأَيُّهَا»): the rest may be on its way. */
export function startsWord(heard: string, word: string): boolean {
  const h = skeleton(plainWord(heard));
  return !!h && skeleton(plainWord(word)).startsWith(h);
}

export function sameWord(heard: string, word: string): boolean {
  return same(norm(plainWord(heard)), norm(plainWord(word)));
}

/** Indexes of the tokens that are words (waqf signs and other marks are not). */
export const wordIndexes = (tokens: string[]) =>
  tokens.map((t, i) => (plainWord(t) ? i : -1)).filter((i) => i >= 0);

export interface Alignment {
  /** One state per ayah word. */
  states: WordState[];
  /** For each ayah word, the heard word it matched (ok) or that was said in its place (wrong); -1 if none. */
  heardOf: number[];
  /** For each ayah word matched, the heard index after the words it used; -1 if none. */
  heardEnd: number[];
  /** Heard words that matched nothing. */
  extra: string[];
  /** How well the whole fits: compared between two readings of the same words. */
  score: number;
}

export const MATCH = 10;
/** Each run of skipped ayah words costs GAP; in live mode each skipped word also costs SKIP. */
const SKIP = 3;
const GAP = 4;

/**
 * Aligns heard words with ayah words. `open`: the recitation may not have reached the end yet,
 * so ayah words after the last one reached are "pending" (live recitation). Skipped words then
 * cost a little, a run of them a little more, so one skipped ayah is preferred to scattered gaps.
 * `tail`: how many of those pending words may be marked "wrong" for now by words heard after the
 * last match (all of them by default).
 */
export function align(
  heard: string[],
  words: string[],
  opts: { open?: boolean; tail?: number } = {},
): Alignment {
  const open = !!opts.open;
  const n = heard.length;
  const m = words.length;
  const hp = heard.map(plainWord);
  const wp = words.map(plainWord);
  const H = hp.map(norm);
  const W = wp.map(norm);
  const H2 = hp.map((p, i) => (i + 1 < n ? norm(p + hp[i + 1]) : null));
  const W2 = wp.map((p, j) => (j + 1 < m ? norm(p + wp[j + 1]) : null));
  // Both ways, one run of missing words is preferred to several scattered ones.
  const skip = open ? SKIP : 0;
  const gap = GAP;
  const NONE = -1e9;
  // best0[i][j] / best1[i][j]: the best score using heard[i..] and words[j..], outside or inside a
  // run of skipped ayah words. A matched ayah word scores MATCH; the end stays free.
  const best0 = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  const best1 = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  const matchHere = (i: number, j: number) => {
    let v = NONE;
    if (same(H[i]!, W[j]!)) v = Math.max(v, MATCH + best0[i + 1]![j + 1]!);
    const h2 = H2[i];
    if (h2 && same(h2, W[j]!)) v = Math.max(v, MATCH + best0[i + 2]![j + 1]!);
    const w2 = W2[j];
    if (w2 && same(H[i]!, w2)) v = Math.max(v, 2 * MATCH + best0[i + 1]![j + 2]!);
    return v;
  };
  for (let i = n; i >= 0; i--) {
    const r0 = best0[i]!;
    const r1 = best1[i]!;
    for (let j = m; j >= 0; j--) {
      if (i === n || j === m) {
        r0[j] = 0;
        r1[j] = 0;
        continue;
      }
      const mt = matchHere(i, j);
      r0[j] = Math.max(mt, best0[i + 1]![j]!, r1[j + 1]! - skip - gap);
      r1[j] = Math.max(mt, best1[i + 1]![j]!, r1[j + 1]! - skip);
    }
  }
  const states = new Array<WordState>(m).fill("missing");
  const heardOf = new Array<number>(m).fill(-1);
  const heardEnd = new Array<number>(m).fill(-1);
  const usedHeard = new Array<boolean>(n).fill(false);
  const take = (j0: number, count: number, h0: number, hn: number) => {
    for (let x = j0; x < j0 + count; x++) {
      states[x] = "ok";
      heardOf[x] = h0;
      heardEnd[x] = h0 + hn;
    }
    for (let h = h0; h < h0 + hn; h++) usedHeard[h] = true;
  };
  let i = 0;
  let j = 0;
  let inGap = false;
  while (i < n && j < m) {
    const here = (inGap ? best1 : best0)[i]![j]!;
    if (same(H[i]!, W[j]!) && here === MATCH + best0[i + 1]![j + 1]!) {
      take(j, 1, i, 1);
      i++;
      j++;
      inGap = false;
    } else if (H2[i] && same(H2[i]!, W[j]!) && here === MATCH + best0[i + 2]![j + 1]!) {
      take(j, 1, i, 2);
      i += 2;
      j++;
      inGap = false;
    } else if (W2[j] && same(H[i]!, W2[j]!) && here === 2 * MATCH + best0[i + 1]![j + 2]!) {
      take(j, 2, i, 1);
      i++;
      j += 2;
      inGap = false;
    } else if (here === (inGap ? best1 : best0)[i + 1]![j]!) i++;
    else {
      j++;
      inGap = true;
    }
  }
  // Runs of unmatched ayah words: "wrong" when unmatched heard words sit in their place, else
  // "missing"; in open mode the run after the last word reached is pending, except that heard
  // words already said after the last match fill its first words as "wrong" for now.
  let last = -1;
  for (let x = m - 1; x >= 0; x--)
    if (states[x] === "ok") {
      last = x;
      break;
    }
  let k = 0;
  while (k < m) {
    if (states[k] === "ok") {
      k++;
      continue;
    }
    let e = k;
    while (e < m && states[e] !== "ok") e++;
    const from = k > 0 ? heardEnd[k - 1]! : 0;
    const to = e < m ? heardOf[e]! : n;
    const unused: number[] = [];
    for (let h = Math.max(0, from); h < Math.min(to, n); h++) if (!usedHeard[h] && hp[h]) unused.push(h);
    if (open && e === m && k > last) {
      for (let x = k; x < e; x++) {
        const u = x - k;
        if (u < Math.min(unused.length, opts.tail ?? Infinity)) {
          states[x] = "wrong";
          heardOf[x] = unused[u]!;
        } else states[x] = "pending";
      }
    } else if (unused.length)
      for (let x = k; x < e; x++) {
        states[x] = "wrong";
        heardOf[x] = unused[Math.min(x - k, unused.length - 1)]!;
      }
    k = e;
  }
  return { states, heardOf, heardEnd, extra: heard.filter((_, h) => !usedHeard[h]), score: best0[0]![0]! };
}

/** Splits recognized or typed text into words (punctuation dropped). */
export const toWords = (text: string) =>
  text
    .replace(/[.,،؛;:!?؟"«»()[\]{}…\-–—]/g, " ")
    .split(/\s+/)
    .filter((w) => plainWord(w));
