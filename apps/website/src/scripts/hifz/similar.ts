/**
 * Similar ayahs (المتشابهات) on the memorization page: which ayahs resemble one (/data/similar.json,
 * built from the text), which of its words belong to a phrase repeated in another ayah (to colour
 * them), and which words of a similar ayah differ from it (to show the difference).
 */
import { align, plainWord } from "./align";

let loading: Promise<number[][]> | null = null;
const load = () =>
  (loading ??= fetch("/data/similar.json")
    .then((r) => r.json() as Promise<number[][]>)
    .catch((e) => {
      loading = null;
      throw e;
    }));

/** Converts between "s:a" and the position in the mushaf, given each surah's ayah count. */
export function keyIndex(counts: number[]) {
  const starts: number[] = [];
  let n = 0;
  for (const c of counts) {
    starts.push(n);
    n += c;
  }
  return {
    index: (key: string) => {
      const [s, a] = key.split(":").map(Number) as [number, number];
      return (starts[s - 1] ?? 0) + a - 1;
    },
    key: (i: number) => {
      let s = 0;
      while (s + 1 < starts.length && starts[s + 1]! <= i) s++;
      return `${s + 1}:${i - starts[s]! + 1}`;
    },
  };
}

/** The ayahs similar to this one, most similar first. */
export async function similarTo(key: string, ki: ReturnType<typeof keyIndex>): Promise<string[]> {
  const all = await load();
  return (all[ki.index(key)] ?? []).map((i) => ki.key(i));
}

/** For each word of `a`: part of a run of three or more words that `b` also has. */
export function sharedWords(a: string[], b: string[]): boolean[] {
  const pa = a.map(plainWord);
  const pb = b.map(plainWord);
  const out = new Array<boolean>(a.length).fill(false);
  const grams = new Set<string>();
  for (let k = 0; k + 2 < pb.length; k++) grams.add(`${pb[k]} ${pb[k + 1]} ${pb[k + 2]}`);
  for (let k = 0; k + 2 < pa.length; k++)
    if (grams.has(`${pa[k]} ${pa[k + 1]} ${pa[k + 2]}`)) out[k] = out[k + 1] = out[k + 2] = true;
  if (pa.length < 3 && pa.join(" ") === pb.join(" ")) out.fill(true);
  return out;
}

/** For each word of `other`: different from `base` (not found in order). */
export function differentWords(base: string[], other: string[]): boolean[] {
  const r = align(other, base);
  const used = new Set(r.heardOf.filter((h, j) => h >= 0 && r.states[j] === "ok"));
  return other.map((_, i) => !used.has(i));
}
