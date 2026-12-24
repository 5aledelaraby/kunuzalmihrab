/** Looks words up in the books' word index (scripts/books-dist.mjs), without a server. */
import { shardOf, tokens } from "../../lib/books/words";
import { wordFile } from "./store";

export interface Hit {
  /** Page number in the whole library. */
  gid: number;
  score: number;
}
export interface Found {
  /** The words as the index writes them, for highlighting. */
  terms: Set<string>;
  hits: Hit[];
  /** True when no page holds all the words, so pages with some of them are given. */
  some: boolean;
}
export interface Range {
  from: number;
  to: number;
}

function varint(b: Uint8Array, p: number): [number, number] {
  let n = 0;
  let mul = 1;
  let c = 128;
  while (c > 127) {
    c = b[p++] ?? 0;
    n += (c & 127) * mul;
    mul *= 128;
  }
  return [n, p];
}

/** Page → weight for one word, inside the wanted ranges. */
async function places(
  term: string,
  ranges: readonly Range[] | null,
  v: string,
): Promise<Map<number, number>> {
  const b = await wordFile(shardOf(term), v);
  // The index names words by their UTF-8 bytes.
  const name = new TextEncoder().encode(term);
  const out = new Map<number, number>();
  let p = 0;
  while (p < b.length) {
    const len = b[p++] ?? 0;
    let same = len === name.length;
    for (let i = 0; same && i < len; i++) same = b[p + i] === name[i];
    p += len;
    let size: number;
    [, p] = varint(b, p);
    [size, p] = varint(b, p);
    if (!same) {
      p += size;
      continue;
    }
    const end = p + size;
    let gid = 0;
    let r = 0;
    while (p < end) {
      let n: number;
      [n, p] = varint(b, p);
      gid += Math.floor(n / 4);
      if (ranges) {
        while (r < ranges.length && (ranges[r]?.to ?? 0) <= gid) r++;
        const range = ranges[r];
        if (!range) break;
        if (gid < range.from) continue;
      }
      out.set(gid, 1 + (n % 4) * 0.6);
    }
    break;
  }
  return out;
}

/**
 * Pages that hold the words of a query, the best first. ranges: only there (in page order), or
 * everywhere when null. stop: words on almost every page, which find nothing by themselves.
 */
export async function find(
  query: string,
  ranges: readonly Range[] | null,
  stop: ReadonlySet<string>,
  v: string,
): Promise<Found> {
  const all = [...new Set(tokens(query))];
  const terms = all.filter((t) => !stop.has(t));
  const marks = new Set(all);
  if (terms.length === 0) return { terms: marks, hits: [], some: false };
  const lists = await Promise.all(terms.map((t) => places(t, ranges, v)));
  const weight = lists.map((l) => 1 / Math.log2(8 + l.size));
  const byLength = lists.map((_, i) => i).sort((x, y) => (lists[x]?.size ?? 0) - (lists[y]?.size ?? 0));
  const hits: Hit[] = [];
  for (const [gid] of lists[byLength[0] ?? 0] ?? []) {
    let score = 0;
    let every = true;
    for (let i = 0; i < lists.length && every; i++) {
      const w = lists[i]?.get(gid);
      if (w === undefined) every = false;
      else score += w * (weight[i] ?? 0);
    }
    if (every) hits.push({ gid, score });
  }
  let some = false;
  if (hits.length === 0 && terms.length > 1) {
    const sum = new Map<number, { n: number; score: number }>();
    lists.forEach((l, i) => {
      for (const [gid, w] of l) {
        const s = sum.get(gid) ?? { n: 0, score: 0 };
        s.n++;
        s.score += w * (weight[i] ?? 0);
        sum.set(gid, s);
      }
    });
    const most = Math.max(0, ...[...sum.values()].map((s) => s.n));
    if (most > 1 || terms.length === 2) {
      some = true;
      for (const [gid, s] of sum) if (s.n === most) hits.push({ gid, score: s.score });
    }
  }
  hits.sort((x, y) => y.score - x.score || x.gid - y.gid);
  return { terms: marks, hits, some };
}
