import { t } from "@mihrab/i18n";
import type { APIRoute } from "astro";
import { BOOKS } from "../lib/books/catalog";
import { ENTRIES } from "../lib/encyclopedia";
import { COLLECTIONS } from "../lib/hadith-books";
import { ADHKAR_PAGES } from "../lib/adhkar-pages";
import { PRAYER_CITIES } from "../lib/prayer-cities";
import { QURAN_DUAS } from "../lib/quran-duas";
import { SITE_URL, policy } from "../lib/site";
import { STORIES } from "../lib/stories";
import { TOPICS } from "../lib/topics";
import { MORE_TOPICS } from "../lib/topics-more";

/** /llms.txt: a short Markdown map of the site for AI assistants (llmstxt.org). */
export const GET: APIRoute = () => {
  const site = SITE_URL.replace(/\/$/, "");
  const lines = [
    `# ${t("ar", "brand.name")} — ${t("en", "brand.name")}`,
    "",
    `> ${t("en", "brand.description")} ${t("ar", "brand.description")}`,
    "",
    "Arabic is the default language (/ar); English is under /en; the main pages are also in 17 more languages (/fr, /tr, /ur, /id, /bn, /fa, /ms, /ru, /zh, /es, /pt, /it, /nl, /sq, /th, /sw, /vi).",
    "",
    "## Sections",
    "",
    `- [القرآن الكريم — The Holy Quran](${site}/ar/quran): the 114 surahs${policy.quranText ? ", in the Madinah Mushaf script, with al-Muyassar tafsir and more tafsirs" : ""}`,
    ...(policy.quranText
      ? [
          `- [صفحة لكل آية — One page per ayah](${site}/ar/quran/2/255): e.g. /ar/quran/{surah}/{ayah}, with tafsir, listening and topics`,
          `- [مواضيع القرآن — Quran topics](${site}/ar/topics): ${TOPICS.length + MORE_TOPICS.length} topics in Arabic and English (${TOPICS.length} of them in every language), each the ayahs that mention it or a well-known passage, with tafsir and short answers (how many times, in which surahs)`,
          `- [قصص القرآن — Stories from the Quran](${site}/ar/stories): ${STORIES.filter((s) => s.published).length} stories, each with its ayahs and tafsir`,
          `- [فهرس السور — Surah index](${site}/ar/quran/fahras): ayah counts, Makki/Madani, order of revelation`,
          `- [آيات السجدة — Sajdah ayahs](${site}/ar/quran/sajdah)`,
          `- [الأجزاء — Juz index](${site}/ar/quran/juz): the 30 juz, in every language of the site`,
        ]
      : [`- [الأجزاء — Juz index](${site}/ar/quran/juz)`]),
    ...(policy.reciters
      ? [
          `- [القرّاء — Reciters](${site}/ar/reciters): reciters and their recitations, by riwayah`,
          `- [إذاعة القرآن — Quran radio](${site}/ar/radio)`,
        ]
      : []),
    `- [حفظ القرآن وتسميعه — Memorize the Quran](${site}/ar/hifz): listen and repeat, recite to test yourself, spaced review, daily plan`,
    `- [ختمة القرآن — Khatma planner](${site}/ar/khatma)`,
    `- [صانع فيديو الآيات — Ayah video and image maker](${site}/ar/media)`,
    `- [تعليم القرآن بالتجويد — Learn tajweed](${site}/ar/tajweed): 12 lessons with coloured examples from the Quran, Tuhfat al-Atfal and al-Jazariyyah in full, «name the rule» practice`,
    `- [اختبر حفظك — Test your memorization](${site}/ar/games)`,
    `- [الأحاديث — Hadith](${site}/ar/hadith): ${COLLECTIONS.map((c) => c.en).join(", ")}, book by book in Arabic; [الأذكار — Adhkar](${site}/ar/adhkar), with ${ADHKAR_PAGES.length} Arabic pages by occasion quoted from the hadith collections, e.g. ${site}/ar/adhkar/sabah and ${site}/ar/adhkar/istikhara`,
    `- [الكتب الإسلامية — Islamic books](${site}/ar/books): ${BOOKS.length} classic books in Arabic in full (tafsir, hadith, creed, fiqh, seerah, history, language), a page per book with its contents, and [search inside all of them](${site}/ar/books/search)`,
    `- [أسماء الله الحسنى — The 99 names of Allah](${site}/ar/asmaa), with a page for each name in Arabic: its meaning quoted from classic books and the ayahs that hold it, e.g. ${site}/ar/asmaa/ar-razzaq`,
    `- [أدعية القرآن — Duas of the Quran](${site}/ar/duas): ${QURAN_DUAS.length} duas of the prophets and the righteous, a page each in Arabic and English, e.g. ${site}/en/duas/yunus and ${site}/en/duas/rabbi-zidni-ilma`,
    `- [مواقيت الصلاة — Prayer times](${site}/ar/prayer), with a page in Arabic for each of ${PRAYER_CITIES.length} cities in Egypt, Saudi Arabia, the UAE, Kuwait and Qatar, e.g. ${site}/ar/prayer/cairo; [إمساكية رمضان — Ramadan timetables](${site}/ar/prayer/ramadan); [القبلة — Qibla compass](${site}/ar/qibla)`,
    `- [الموسوعة — Encyclopedia](${site}/ar/encyclopedia): ${ENTRIES.length} topics (creed, worship, dealings, seerah, the prophets, character, Quran and hadith sciences), each with its chapters in the books, its hadith and its ayahs; [every surah in the books of tafsir](${site}/ar/encyclopedia/tafsir)`,
    `- [English home](${site}/en)`,
    "",
    "## Optional",
    "",
    `- [Full map: every surah, juz and topic](${site}/llms-full.txt)`,
    `- [Sitemap](${site}/sitemap-index.xml)`,
    `- [Contact](${site}/ar/contact)`,
    "",
  ];
  return new Response(lines.join("\n"), { headers: { "content-type": "text/markdown; charset=utf-8" } });
};
