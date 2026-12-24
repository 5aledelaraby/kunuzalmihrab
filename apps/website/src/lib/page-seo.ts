/**
 * What search results show for the main pages: a title that says what is on the page in the words
 * people search with, and one honest sentence or two about it. One file for each language in
 * page-seo/. The headings on the pages themselves are not taken from here.
 *
 * Languages other than Arabic and English are written by AI and are open to a native speaker's
 * corrections, like the interface words.
 */
import { formatNumber, type Locale } from "@mihrab/i18n";
import ar from "./page-seo/ar.json";
import en from "./page-seo/en.json";
import fr from "./page-seo/fr.json";
import es from "./page-seo/es.json";
import id from "./page-seo/id.json";
import tr from "./page-seo/tr.json";
import ur from "./page-seo/ur.json";
import bn from "./page-seo/bn.json";
import fa from "./page-seo/fa.json";
import ms from "./page-seo/ms.json";
import ru from "./page-seo/ru.json";
import zh from "./page-seo/zh.json";
import pt from "./page-seo/pt.json";
import it from "./page-seo/it.json";
import nl from "./page-seo/nl.json";
import sq from "./page-seo/sq.json";
import th from "./page-seo/th.json";
import sw from "./page-seo/sw.json";
import vi from "./page-seo/vi.json";
import { reciters } from "./data";

export type SeoPage = keyof typeof ar;
export interface PageSeo {
  title: string;
  description: string;
}

const ALL: Record<Locale, Record<SeoPage, PageSeo>> = {
  ar,
  en,
  fr,
  es,
  id,
  tr,
  ur,
  bn,
  fa,
  ms,
  ru,
  zh,
  pt,
  it,
  nl,
  sq,
  th,
  sw,
  vi,
};

export function pageSeo(locale: Locale, page: SeoPage): PageSeo {
  const { title, description } = ALL[locale][page];
  const count = formatNumber(locale, reciters.length);
  return {
    title: title.replace("{reciters}", count),
    description: description.replace("{reciters}", count),
  };
}
