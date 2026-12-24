/**
 * The words of the qibla and prayer-times pages in every language: the tool itself, how to use it, and
 * the cities whose qibla angle is listed (each language lists the cities its readers live in). One
 * file each in place-text/. Languages other than Arabic and English are open to a native speaker's
 * corrections.
 */
import type { Locale } from "@mihrab/i18n";
import ar from "./place-text/ar.json";
import en from "./place-text/en.json";
import fr from "./place-text/fr.json";
import es from "./place-text/es.json";
import id from "./place-text/id.json";
import tr from "./place-text/tr.json";
import ur from "./place-text/ur.json";
import bn from "./place-text/bn.json";
import fa from "./place-text/fa.json";
import ms from "./place-text/ms.json";
import ru from "./place-text/ru.json";
import zh from "./place-text/zh.json";
import pt from "./place-text/pt.json";
import it from "./place-text/it.json";
import nl from "./place-text/nl.json";
import sq from "./place-text/sq.json";
import th from "./place-text/th.json";
import sw from "./place-text/sw.json";
import vi from "./place-text/vi.json";

const TEXT: Record<Locale, typeof en> = {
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

export type PlaceText = typeof en;
export const placeText = (locale: Locale): PlaceText => TEXT[locale];
