import { t } from "@mihrab/i18n";
import type { APIRoute } from "astro";
import { juzIndex, surahs } from "../lib/data";
import { COLLECTIONS, hadithCount } from "../lib/hadith-books";
import { ADHKAR_PAGES } from "../lib/adhkar-pages";
import { NAMES } from "../lib/asmaa";
import { NAME_SLUGS } from "../lib/asmaa-pages";
import { PRAYER_CITIES, RAMADAN_COUNTRIES, ramadanPath } from "../lib/prayer-cities";
import { QURAN_DUAS } from "../lib/quran-duas";
import { SITE_URL, policy } from "../lib/site";
import { STORIES } from "../lib/stories";
import { storyTitle } from "../lib/story-copy";
import { TOPICS, TOPIC_CATEGORIES, TOPIC_CATEGORY } from "../lib/topics";
import { topicName } from "../lib/topic-copy";
import { MORE_TOPICS } from "../lib/topics-more";

/**
 * /llms-full.txt: the full map of the site for AI assistants (llmstxt.org): every surah with its
 * page in Arabic and English, every juz, every topic, and how ayah addresses are built.
 */
export const GET: APIRoute = () => {
  const site = SITE_URL.replace(/\/$/, "");
  const place = (p: string) => (p === "makkah" ? "Makki / مكية" : "Madani / مدنية");
  const topics = [
    ...[...TOPICS, ...MORE_TOPICS].map((x) => ({ slug: x.slug, ar: x.ar, en: topicName(x.slug, "en") })),
  ];
  const lines = [
    `# ${t("ar", "brand.name")} — ${t("en", "brand.name")} (full map)`,
    "",
    `> ${t("en", "brand.description")} ${t("ar", "brand.description")}`,
    "",
    `Short map: ${site}/llms.txt. Sitemap: ${site}/sitemap-index.xml.`,
    "",
    "## Addresses",
    "",
    `- Surah: ${site}/ar/quran/{surah} (Arabic), ${site}/en/quran/{surah} (English); 17 more languages use their code (/fr, /tr, /ur, /id, /bn, /fa, /ms, /ru, /zh, /es, /pt, /it, /nl, /sq, /th, /sw, /vi).`,
    ...(policy.quranText
      ? [
          `- Ayah: ${site}/ar/quran/{surah}/{ayah} (its own page, with tafsir and listening), e.g. ${site}/ar/quran/2/255; short links ${site}/2:255 work too.`,
          `- Mushaf page: ${site}/ar/quran/page/{1-604}; juz: ${site}/ar/quran/juz/{1-30}; hizb: ${site}/ar/quran/hizb/{1-60}.`,
        ]
      : []),
    `- Search: ${site}/ar/search?q={words} (Arabic with or without diacritics, or a translation in the page language).`,
    "",
    "## Surahs — السور",
    "",
    ...surahs.map(
      (s) =>
        `- [${s.number}. سورة ${s.nameArabic} — Surah ${s.nameSimple}](${site}/ar/quran/${s.number}) · ${place(s.revelationPlace)} · ${s.versesCount} ayahs · [English](${site}/en/quran/${s.number})`,
    ),
    "",
    ...(policy.quranText
      ? [
          "## Juz — الأجزاء",
          "",
          ...juzIndex.map(
            (j) =>
              `- [الجزء ${j.number} — Juz ${j.number}](${site}/ar/quran/juz/${j.number}) · ${j.start.surah}:${j.start.ayah} – ${j.end.surah}:${j.end.ayah}`,
          ),
          "",
          "## Topics — مواضيع القرآن",
          "",
          ...TOPIC_CATEGORIES.flatMap((c) => {
            const list = topics.filter(
              (x) => (TOPIC_CATEGORY[x.slug] ?? MORE_TOPICS.find((m) => m.slug === x.slug)?.cat) === c.id,
            );
            return list.length
              ? [
                  `### ${c.ar} — ${c.en}`,
                  "",
                  ...list.map(
                    (x) =>
                      `- [${x.ar}](${site}/ar/topics/${x.slug}) · [${x.en}](${site}/en/topics/${x.slug})`,
                  ),
                  "",
                ]
              : [];
          }),
          "## Stories — قصص القرآن",
          "",
          ...STORIES.filter((s) => s.published).map(
            (s) =>
              `- [${storyTitle(s, "ar")} — ${storyTitle(s, "en")}](${site}/ar/stories/${s.id}) · [English](${site}/en/stories/${s.id})`,
          ),
          "",
        ]
      : []),
    "## Hadith — الأحاديث",
    "",
    ...COLLECTIONS.map((c) => `- [${c.ar} — ${c.en}](${site}/ar/hadith/${c.id}) · ${hadithCount(c)} hadith`),
    "",
    "## Adhkar and duas by occasion, from the hadith — أذكار وأدعية مكتوبة",
    "",
    ...ADHKAR_PAGES.map((p) => `- [${p.name}](${site}/ar/adhkar/${p.slug})`),
    "",
    "## Duas of the Quran — أدعية القرآن",
    "",
    ...QURAN_DUAS.map(
      (d) => `- [${d.ar.name}](${site}/ar/duas/${d.slug}) · [${d.en.name}](${site}/en/duas/${d.slug})`,
    ),
    "",
    "## The names of Allah — أسماء الله الحسنى",
    "",
    ...NAMES.flatMap((x) => {
      const slug = NAME_SLUGS.get(x.n);
      return slug ? [`- [${x.ar} — ${x.tr}](${site}/ar/asmaa/${slug})`] : [];
    }),
    "",
    "## Prayer times in Egypt — مواقيت الصلاة في مصر",
    "",
    ...RAMADAN_COUNTRIES.map((c) => `- [إمساكية رمضان في ${c.name}](${site}${ramadanPath(c)})`),
    ...PRAYER_CITIES.map((c) => `- [${c.name}](${site}/ar/prayer/${c.slug})`),
    "",
    "## Other sections",
    "",
    `- [حفظ القرآن وتسميعه — Memorize the Quran](${site}/ar/hifz) (listen and repeat, recite and check, spaced review, daily plan)`,
    `- [القرّاء — Reciters](${site}/ar/reciters) · [إذاعة القرآن — Quran radio](${site}/ar/radio) · [ختمة — Khatma planner](${site}/ar/khatma)`,
    `- [فهرس السور — Surah index](${site}/ar/quran/fahras) · [آيات السجدة — Sajdah ayahs](${site}/ar/quran/sajdah)`,
    `- [الأحاديث — Hadith](${site}/ar/hadith) · [الأذكار — Adhkar](${site}/ar/adhkar) · [الأدعية — Duas](${site}/ar/duas) · [الموسوعة — Encyclopedia](${site}/ar/encyclopedia)`,
    `- [صانع فيديو الآيات — Ayah video maker](${site}/ar/media) · [اختبر حفظك — Test your memorization](${site}/ar/games)`,
    `- [تعليم القرآن بالتجويد — Learn tajweed](${site}/ar/tajweed) · [مواقيت الصلاة — Prayer times](${site}/ar/prayer) · [القبلة — Qibla](${site}/ar/qibla)`,
    "",
    "## Sources",
    "",
    "- Quran text, tafsir, translations, recitations, qira'at and search: Quran Foundation (quran.foundation) and the sources named on each page.",
    "",
  ];
  return new Response(lines.join("\n"), { headers: { "content-type": "text/markdown; charset=utf-8" } });
};
