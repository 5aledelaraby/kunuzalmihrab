import type { APIRoute } from "astro";
import { reciters, riwayahById, surahs } from "../../lib/data";
import { policy } from "../../lib/site";

/**
 * Static catalogue used by the audio player: surah names and every recitation with its
 * server and surah availability (from the MP3Quran import). Fetched once, cached by the browser.
 */
export const GET: APIRoute = () => {
  const catalog = {
    surahs: surahs.map((s) => ({ n: s.number, ar: s.nameArabic, en: s.nameSimple })),
    recitations: policy.reciters
      ? reciters.flatMap((r) =>
          r.recitations.map((m) => ({
            id: m.id,
            reciterId: r.id,
            reciterAr: r.nameAr,
            reciterEn: r.nameEn,
            nameAr: m.nameAr,
            nameEn: m.nameEn,
            riwayahAr: riwayahById.get(m.riwayahId)?.nameAr ?? null,
            riwayahEn: riwayahById.get(m.riwayahId)?.nameEn ?? null,
            server: m.server,
            surahs: m.surahs,
          })),
        )
      : [],
  };
  return new Response(JSON.stringify(catalog), { headers: { "content-type": "application/json; charset=utf-8" } });
};
