import type { APIRoute } from "astro";
import { ayahs } from "../../lib/data";
import { policy } from "../../lib/site";
import { plainWord } from "../../scripts/hifz/align";

/**
 * Similar ayahs (المتشابهات), worked out here from the Quran text itself: two ayahs are similar
 * when they share runs of three words or more (or are nearly the same, for short ayahs). For each
 * ayah, in mushaf order, the positions (0 = Al-Fatiha 1) of at most six similar ayahs, most similar
 * first. Used by the memorization page; loaded only when needed.
 */
export const GET: APIRoute = () => {
  if (!policy.quranText) return Response.json([]);
  const list = [...ayahs].sort((a, b) => a.surah - b.surah || a.ayah - b.ayah);
  const words = list.map((a) => a.textUthmani.split(/\s+/).map(plainWord).filter(Boolean));
  const grams = words.map((ws) => {
    const g = new Set<string>();
    if (ws.length < 3) g.add(ws.join(" "));
    for (let k = 0; k + 2 < ws.length; k++) g.add(`${ws[k]} ${ws[k + 1]} ${ws[k + 2]}`);
    return g;
  });
  const index = new Map<string, number[]>();
  grams.forEach((g, i) => {
    for (const x of g) {
      const l = index.get(x);
      if (l) l.push(i);
      else index.set(x, [i]);
    }
  });
  const out = grams.map((g, i) => {
    const shared = new Map<number, number>();
    for (const x of g) {
      const l = index.get(x)!;
      // A phrase in very many ayahs (a common ending) says little about which two are alike.
      if (l.length > 40) continue;
      for (const j of l) if (j !== i) shared.set(j, (shared.get(j) ?? 0) + 1);
    }
    return [...shared]
      .map(([j, n]) => ({ j, n, score: n / Math.max(1, Math.min(g.size, grams[j]!.size)) }))
      .filter((x) => x.n >= 2 || x.score >= 0.5)
      .sort((a, b) => b.score - a.score || b.n - a.n || a.j - b.j)
      .slice(0, 6)
      .map((x) => x.j);
  });
  return Response.json(out);
};
