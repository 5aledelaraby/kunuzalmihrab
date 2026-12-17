import type { APIRoute } from "astro";
import { ayahs } from "../../lib/data";

/**
 * The first and last ayah of each of the 604 mushaf pages, as ["2:6", "2:16"], for reporting a
 * finished khatma portion to Quran.com (scripts/qid-sync.ts). Built from the stored dataset.
 */
export const GET: APIRoute = () => {
  const pages: [string, string][] = [];
  for (const a of ayahs) {
    const i = a.page - 1;
    const p = (pages[i] ??= [a.key, a.key]);
    p[1] = a.key;
  }
  return new Response(JSON.stringify(pages), { headers: { "content-type": "application/json" } });
};
