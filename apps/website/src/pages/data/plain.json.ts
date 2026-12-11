import type { APIRoute } from "astro";
import { ayahs } from "../../lib/data";
import { policy } from "../../lib/site";
import { plainWord } from "../../scripts/hifz/align";

/**
 * Every ayah in plain letters (no marks), in mushaf order: what «identify the ayah by voice» on the
 * memorization page compares a recitation with. Loaded only when someone uses it.
 */
export const GET: APIRoute = () => {
  if (!policy.quranText) return Response.json([]);
  const list = [...ayahs].sort((a, b) => a.surah - b.surah || a.ayah - b.ayah);
  return Response.json(
    list.map((a) =>
      a.textUthmani
        .split(/\s+/)
        .map(plainWord)
        .filter(Boolean)
        .join(" "),
    ),
  );
};
