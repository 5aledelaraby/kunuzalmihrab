/**
 * The memorization articles (lib/hifz-articles.ts) and the guides (lib/guides.ts) in more
 * languages than Arabic and English: each file in articles-tr/ holds one language's articles and
 * the few words around them. A language or article missing there shows the English.
 */
import { t, type Locale } from "@mihrab/i18n";
import type { ArticleText } from "./hifz-articles";
import ms from "./articles-tr/ms.json";
import es from "./articles-tr/es.json";
import ru from "./articles-tr/ru.json";
import bn from "./articles-tr/bn.json";
import fr from "./articles-tr/fr.json";
import id from "./articles-tr/id.json";
import tr from "./articles-tr/tr.json";
import ur from "./articles-tr/ur.json";
import fa from "./articles-tr/fa.json";
import pt from "./articles-tr/pt.json";
import it from "./articles-tr/it.json";
import nl from "./articles-tr/nl.json";
import sq from "./articles-tr/sq.json";
import th from "./articles-tr/th.json";
import sw from "./articles-tr/sw.json";
import vi from "./articles-tr/vi.json";
import zh from "./articles-tr/zh.json";

interface Pack {
  ui: Record<string, string>;
  hifz: Record<string, ArticleText>;
  guides: Record<string, ArticleText>;
}
const PACKS = { id, ur, fa, pt, it, nl, sq, th, sw, vi, zh, tr, fr, bn, ms, es, ru } as unknown as Partial<
  Record<Locale, Pack>
>;

/** One article in a language: its own text, else the English. */
export function articleText(
  article: { slug: string; ar: ArticleText; en: ArticleText },
  kind: "hifz" | "guides",
  locale: Locale,
): ArticleText {
  if (locale === "ar") return article.ar;
  return PACKS[locale]?.[kind][article.slug] ?? article.en;
}

/** Links around the articles that the site's own words already name in every language. */
const SHARED: Partial<Record<string, Parameters<typeof t>[1]>> = {
  "Quran surah index": "nav.surahIndex",
  "Quran topics": "nav.topics",
  "Memorization and recitation": "nav.hifz",
  "Reading and memorization guides": "nav.guides",
  "Related resources": "nav.more",
  "Related Quran resources": "nav.more",
};

/** The words around the articles: Arabic and English as written, else this language's, else the English. */
export const articleWords =
  (locale: Locale) =>
  (arabic: string, english: string): string => {
    if (locale === "ar") return arabic;
    if (locale === "en") return english;
    const shared = SHARED[english];
    return PACKS[locale]?.ui[english] ?? (shared ? t(locale, shared) : english);
  };
