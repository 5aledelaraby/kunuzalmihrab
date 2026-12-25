import type { APIRoute, GetStaticPaths } from "astro";
import { ayahOfDay } from "../../../lib/daily";
import { muyassar, surahs, translation } from "../../../lib/data";
import { stripTashkeel } from "../../../lib/text";

/** «آية اليوم» (verse of the day) for the homepage: one small file per day of the year (1–366). */
export const getStaticPaths: GetStaticPaths = () =>
  Array.from({ length: 366 }, (_, i) => ({ params: { n: String(i + 1) } }));

export const GET: APIRoute = ({ params }) => {
  const a = ayahOfDay(Number(params.n));
  const s = surahs.find((x) => x.number === a.surah)!;
  return new Response(
    JSON.stringify({
      key: a.key,
      surah: a.surah,
      ayah: a.ayah,
      surahAr: s.nameArabic,
      surahEn: s.nameSimple,
      text: a.textUthmani,
      tafsir: muyassar?.verses[a.key] ? stripTashkeel(muyassar.verses[a.key] as string) : null,
      translation: translation?.verses[a.key] ?? null,
    }),
    { headers: { "content-type": "application/json; charset=utf-8" } },
  );
};
