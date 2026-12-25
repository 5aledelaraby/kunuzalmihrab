import { ADHKAR_PAGES } from "./adhkar-pages";
import { ENTRIES } from "./encyclopedia";
import { NAME_SLUGS } from "./asmaa-pages";
import { COLLECTIONS } from "./hadith-books";
import { LESSONS } from "./tajweed-lessons";
import { AUTHORS, BOOKS, SUBJECTS, booksIn } from "./books/catalog";
import { alternates, localizedUrl, type SitemapUrl } from "@mihrab/seo";
import { ayahs, pageIndex, reciters, riwayat, surahs } from "./data";
import { GUIDES } from "./guides";
import { HIFZ_ARTICLES } from "./hifz-articles";
import { PRAYER_CITIES, RAMADAN_COUNTRIES, ramadanPath } from "./prayer-cities";
import { QURAN_DUAS } from "./quran-duas";
import { SITE_URL, localesFor, policy } from "./site";
import { STORIES } from "./stories";
import { TOPICS } from "./topics";
import { MORE_TOPICS } from "./topics-more";

/** Every locale variant of a path, each listing all alternates (hreflang in sitemaps). */
const variants = (path: string, lastmod?: string): SitemapUrl[] =>
  localesFor(path).map((l) => ({
    loc: localizedUrl(SITE_URL, l, path),
    ...(lastmod ? { lastmod } : {}),
    alternates: alternates(SITE_URL, localesFor(path), path, "ar"),
  }));

export const SITEMAPS = {
  core: () =>
    [
      "",
      "/quran",
      "/quran/juz",
      "/reciters",
      "/encyclopedia",
      "/sources",
      "/privacy",
      "/terms",
      "/contact",
      "/hadith",
      "/asmaa",
      ...[...NAME_SLUGS.values()].map((slug) => `/asmaa/${slug}`),
      "/qibla",
      "/adhkar",
      ...ADHKAR_PAGES.map((p) => `/adhkar/${p.slug}`),
      "/radio",
      "/khatma",
      "/prayer",
      ...RAMADAN_COUNTRIES.map((c) => ramadanPath(c).replace("/ar", "")),
      "/hijri",
      ...PRAYER_CITIES.map((c) => `/prayer/${c.slug}`),
      "/install",
      "/media",
      "/hifz",
      "/explore",
      "/duas",
      ...QURAN_DUAS.map((d) => `/duas/${d.slug}`),
      "/games",
      "/tajweed",
      "/tajweed/practice",
      "/tajweed/check",
      "/tajweed/matn/tuhfa",
      "/tajweed/matn/jazariyya",
      ...LESSONS.map((l) => `/tajweed/${l.slug}`),
      "/games/complete-ayah",
      "/games/which-surah",
      "/games/ayah-count",
      "/quran/fahras",
      "/quran/sajdah",
      ...COLLECTIONS.flatMap((c) => [
        `/hadith/${c.id}`,
        ...(c.books.length > 1 ? c.books.map((b) => `/hadith/${c.id}/${b.n}`) : []),
      ]),
      ...HIFZ_ARTICLES.flatMap((a) => variants(`/hifz/${a.slug}`, a.date)),
      "/guides",
      ...GUIDES.flatMap((g) => variants(`/guides/${g.slug}`, g.date)),
    ].flatMap((entry) => (typeof entry === "string" ? variants(entry) : [entry])),
  // Text pages are listed only when their text may be shown (no thin, empty pages in sitemaps).
  quran: () =>
    policy.quranText
      ? [
          ...surahs.flatMap((s) => variants(`/quran/${s.number}`)),
          ...Array.from({ length: 30 }, (_, i) => variants(`/quran/juz/${i + 1}`)).flat(),
          ...pageIndex.flatMap((p) => variants(`/quran/page/${p.number}`)),
          ...Array.from({ length: 60 }, (_, i) => variants(`/quran/hizb/${i + 1}`)).flat(),
          ...variants("/topics"),
          ...[...TOPICS, ...MORE_TOPICS].flatMap((tp) => variants(`/topics/${tp.slug}`)),
          ...variants("/stories"),
          ...STORIES.filter((st) => st.published).flatMap((st) => variants(`/stories/${st.id}`)),
        ]
      : [],
  ayahs: () => (policy.quranText ? ayahs.flatMap((a) => variants(`/quran/${a.surah}/${a.ayah}`)) : []),
  books: () => [
    ...variants("/books"),
    ...variants("/books/search"),
    ...(AUTHORS.length > 0 ? variants("/books/authors") : []),
    ...SUBJECTS.filter((s) => booksIn(s.id).length > 0).flatMap((s) => variants(`/books/subject/${s.id}`)),
    ...BOOKS.flatMap((b) => variants(`/books/${b.slug}`)),
  ],
  encyclopedia: () => [
    ...variants("/encyclopedia/tafsir"),
    ...ENTRIES.flatMap((e) => variants(`/encyclopedia/${e.slug}`)),
  ],
  reciters: () =>
    policy.reciters
      ? [
          ...reciters.flatMap((r) => variants(`/reciters/${r.id}`)),
          ...riwayat
            .filter((w) => reciters.some((r) => r.recitations.some((m) => m.riwayahId === w.id)))
            .flatMap((w) => variants(`/reciters/riwayah/${w.id}`)),
        ]
      : [],
} as const;
