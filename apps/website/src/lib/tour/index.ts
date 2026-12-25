import type { Locale } from "@mihrab/i18n";
import ar from "./ar.json";
import bn from "./bn.json";
import en from "./en.json";
import es from "./es.json";
import fa from "./fa.json";
import fr from "./fr.json";
import id from "./id.json";
import it from "./it.json";
import ms from "./ms.json";
import nl from "./nl.json";
import pt from "./pt.json";
import ru from "./ru.json";
import sq from "./sq.json";
import sw from "./sw.json";
import th from "./th.json";
import tr from "./tr.json";
import ur from "./ur.json";
import vi from "./vi.json";
import zh from "./zh.json";

type All = typeof ar;
/** The other languages leave out what is in Arabic and English only; a tour leaves out what has no words. */
type Words = Partial<All> & Pick<All, "next" | "done" | "skip" | "again">;
const WORDS: Record<Locale, Words> = {
  ar,
  bn,
  en,
  es,
  fa,
  fr,
  id,
  it,
  ms,
  nl,
  pt,
  ru,
  sq,
  sw,
  th,
  tr,
  ur,
  vi,
  zh,
};

export const tourWords = (locale: Locale): Words => WORDS[locale];
