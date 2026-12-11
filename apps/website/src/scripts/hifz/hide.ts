/**
 * Which words to hide when testing yourself (الإخفاء): whole ayahs, a random share of the words,
 * every word but its first letter, or every word but the first of each ayah. Random choices are
 * fixed by a seed, so «hide again» gives a new set and a redraw keeps the same one.
 */
export type HidePattern = "all" | "ayah" | "random" | "letter" | "first" | "none";

export interface HideOptions {
  pattern: HidePattern;
  /** For «random»: the share of words hidden (0..100). */
  percent: number;
  seed: number;
}

/** A small seeded random generator (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** For each word of an ayah: hidden (true) or shown. `salt` makes each ayah's draw its own. */
export function hiddenWords(count: number, o: HideOptions, salt: number): boolean[] {
  switch (o.pattern) {
    case "none":
      return new Array<boolean>(count).fill(false);
    case "first":
      return Array.from({ length: count }, (_, i) => i > 0);
    case "random": {
      const k = o.percent <= 0 ? 0 : Math.min(count, Math.max(1, Math.round((count * o.percent) / 100)));
      const r = rng(o.seed * 7919 + salt * 104729);
      const order = Array.from({ length: count }, (_, i) => i).sort(() => r() - 0.5);
      const hide = new Array<boolean>(count).fill(false);
      for (const i of order.slice(0, k)) hide[i] = true;
      return hide;
    }
    default:
      // all, ayah and letter hide every word (letter keeps its first letter visible).
      return new Array<boolean>(count).fill(true);
  }
}

const MARK = /[ؐ-ًؚ-ٰٟۖ-ۭ]/;
const ALIF = /[اأإآٱ]/;

/**
 * A word's first letter (with its marks) and the rest. For a word that starts with the article
 * (ٱلْ…) the letter after it is shown too, since «ا» alone tells nothing.
 */
export function splitFirst(word: string): [string, string] {
  const clusters: string[] = [];
  for (const ch of word) {
    if (clusters.length && (MARK.test(ch) || ch === "ـ")) clusters[clusters.length - 1] += ch;
    else clusters.push(ch);
  }
  const base = (c?: string) => (c ? ([...c][0] ?? "") : "");
  let n = 1;
  if (clusters.length > 3 && ALIF.test(base(clusters[0])) && base(clusters[1]) === "ل") n = 3;
  return [clusters.slice(0, n).join(""), clusters.slice(n).join("")];
}
