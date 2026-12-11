import type { APIRoute } from "astro";
import { ayahs } from "../../../lib/data";
import { policy } from "../../../lib/site";

/** A surah's Uthmani text, ayah by ayah (static; used by the «complete the ayah» game). */
export function getStaticPaths() {
  return policy.quranText ? Array.from({ length: 114 }, (_, i) => ({ params: { n: String(i + 1) } })) : [];
}

export const GET: APIRoute = ({ params }) => {
  const n = Number(params.n);
  return Response.json(ayahs.filter((a) => a.surah === n).map((a) => ({ a: a.ayah, t: a.textUthmani })));
};
