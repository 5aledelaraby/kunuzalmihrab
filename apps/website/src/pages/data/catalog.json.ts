import type { APIRoute } from "astro";
import { reciters, riwayahById, surahs } from "../../lib/data";
import { QF_ID_BASE, QF_RECITERS } from "../../lib/qf-reciters";
import { SITE_URL, policy } from "../../lib/site";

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
        ).concat(
          // Quran.com recitations with word-by-word timing (served through /qf-audio on our server).
          QF_RECITERS.map((q) => ({
            id: QF_ID_BASE + q.qf,
            reciterId: QF_ID_BASE + q.qf,
            reciterAr: q.ar,
            reciterEn: q.en,
            nameAr: `حفص عن عاصم — ${q.styleAr}`,
            nameEn: `Hafs from Asim — ${q.styleEn}`,
            riwayahAr: "حفص عن عاصم",
            riwayahEn: "Hafs from Asim",
            server: `${SITE_URL.replace(/\/$/, "")}/qf-audio/${q.qf}/`,
            surahs: Array.from({ length: 114 }, (_, i) => i + 1),
          })),
        )
      : [],
  };
  return new Response(JSON.stringify(catalog), { headers: { "content-type": "application/json; charset=utf-8" } });
};
