import { COLLECTIONS } from "./hadith-books";
import { LESSONS } from "./tajweed-lessons";
import { alternates, localizedUrl, type SitemapUrl } from "@mihrab/seo";
import { ayahs, pageIndex, reciters, riwayat, surahs } from "./data";
import { GUIDES } from "./guides";
import { HIFZ_ARTICLES } from "./hifz-articles";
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

/** Stories are published in Arabic and English only, so they get their own hreflang pair. */
const STORY_LOCALES = ["ar", "en"] as const;
const storyVariants = (path: string): SitemapUrl[] =>
  STORY_LOCALES.map((l) => ({
    loc: localizedUrl(SITE_URL, l, path),
    alternates: alternates(SITE_URL, STORY_LOCALES, path, "ar"),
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
      "/qibla",
      "/adhkar",
      "/radio",
      "/khatma",
      "/prayer",
      "/media",
      "/hifz",
      "/explore",
      "/duas",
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
          // The Moses-and-al-Khidr topic is a story page in Arabic and English now (it 301s there).
          ...TOPICS.filter((tp) => tp.slug !== "musa-alkhidr").flatMap((tp) =>
            variants(`/topics/${tp.slug}`),
          ),
          ...MORE_TOPICS.filter((tp) => tp.slug !== "musa-alkhidr").flatMap((tp) =>
            variants(`/topics/${tp.slug}`),
          ),
          ...storyVariants("/stories"),
          ...STORIES.filter((st) => st.published).flatMap((st) => storyVariants(`/stories/${st.id}`)),
        ]
      : [],
  ayahs: () => (policy.quranText ? ayahs.flatMap((a) => variants(`/quran/${a.surah}/${a.ayah}`)) : []),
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
