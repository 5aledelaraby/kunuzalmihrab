import type { APIRoute, GetStaticPaths } from "astro";
import { ayahs, muyassar, surahs, translation } from "../../../lib/data";
import { stripTashkeel } from "../../../lib/text";

/**
 * «آية اليوم» (verse of the day) for the homepage: one small file per day of the year (1–366).
 * The ayahs are chosen evenly across the Quran from complete, mid-length ayahs that have
 * al-Muyassar tafsir, so every day of the year shows a different ayah.
 */
const candidates = ayahs.filter((a) => {
  const len = a.textSimple.length;
  return len >= 70 && len <= 260 && !!muyassar?.verses[a.key];
});

export const getStaticPaths: GetStaticPaths = () =>
  Array.from({ length: 366 }, (_, i) => ({ params: { n: String(i + 1) } }));

export const GET: APIRoute = ({ params }) => {
  const n = Number(params.n);
  // A fixed spread over the candidates (7919 is prime, so the 366 picks do not repeat).
  const a = candidates[((n - 1) * 7919) % candidates.length]!;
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
