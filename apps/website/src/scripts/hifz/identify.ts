/**
 * Identify an ayah by voice (اعرف الآية بصوتك): the words heard are compared with every ayah
 * (/data/plain.json, plain letters). Pairs of neighbouring words find the likely places quickly;
 * each is then aligned word by word over that ayah and the two after it (a recitation may run on).
 */
import { align, plainWord, skeleton } from "./align";

interface Index {
  ayahs: string[][];
  pairs: Map<string, number[]>;
  singles: Map<string, number[]>;
}

let loading: Promise<Index> | null = null;
function load(): Promise<Index> {
  loading ??= fetch("/data/plain.json")
    .then((r) => r.json() as Promise<string[]>)
    .then((list) => {
      const ayahs = list.map((t) => t.split(" ").filter(Boolean));
      const pairs = new Map<string, number[]>();
      const singles = new Map<string, number[]>();
      const add = (m: Map<string, number[]>, k: string, i: number) => {
        const l = m.get(k);
        if (!l) m.set(k, [i]);
        else if (l[l.length - 1] !== i) l.push(i);
      };
      ayahs.forEach((ws, i) => {
        const fs = ws.map(skeleton);
        fs.forEach((f, x) => {
          if (f.length >= 3) add(singles, f, i);
          if (x + 1 < fs.length) add(pairs, `${f} ${fs[x + 1]}`, i);
        });
      });
      return { ayahs, pairs, singles };
    })
    .catch((e) => {
      loading = null;
      throw e;
    });
  return loading;
}

export interface Found {
  /** Position in the mushaf (0 = Al-Fatiha 1). */
  index: number;
  /** Of the words heard, how many matched (0..1). */
  share: number;
}

/** The ayahs a recitation most likely is, best first (at most three). */
export async function identify(heard: string[]): Promise<Found[]> {
  const ix = await load();
  const hp = heard.map(plainWord).filter(Boolean);
  if (!hp.length) return [];
  const hf = hp.map(skeleton);
  const score = new Map<number, number>();
  const bump = (i: number, v: number) => score.set(i, (score.get(i) ?? 0) + v);
  for (let x = 0; x + 1 < hf.length; x++)
    for (const i of ix.pairs.get(`${hf[x]} ${hf[x + 1]}`) ?? []) bump(i, 1);
  if (score.size < 3)
    for (const f of hf) {
      const l = ix.singles.get(f);
      if (l && l.length <= 40) for (const i of l) bump(i, 0.3);
    }
  const candidates = [...score]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 14)
    .map(([i]) => i);
  const results: { start: number; ok: number }[] = [];
  for (const c of candidates) {
    for (const from of [c - 1, c]) {
      if (from < 0) continue;
      const window: string[] = [];
      const owner: number[] = [];
      for (let i = from; i < Math.min(ix.ayahs.length, from + 3); i++)
        for (const w of ix.ayahs[i]!) {
          window.push(w);
          owner.push(i);
        }
      const r = align(hp, window, { open: true });
      const ok = r.states.filter((s) => s === "ok").length;
      const first = r.states.indexOf("ok");
      if (first >= 0) results.push({ start: owner[first]!, ok });
    }
  }
  results.sort((a, b) => b.ok - a.ok || a.start - b.start);
  const out: Found[] = [];
  for (const r of results) {
    if (out.some((o) => o.index === r.start)) continue;
    out.push({ index: r.start, share: Math.min(1, r.ok / hp.length) });
    if (out.length === 3) break;
  }
  return out.filter((o) => o.share >= 0.35);
}
