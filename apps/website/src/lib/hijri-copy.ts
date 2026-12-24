/**
 * The words of the Hijri date page in every language (hijri-text.json). The languages besides Arabic
 * and English are written by AI and open to a native speaker's corrections, like the interface words.
 */
import { formatNumber, LOCALE_INFO, type Locale } from "@mihrab/i18n";
import { isoDay, nextEvents, noon, writeGregorian, writeHijri, type HijriWords } from "./hijri";
import TEXT from "./hijri-text.json";

type HijriText = (typeof TEXT)["en"];

/** The page as built: its texts with the next Ramadan's years, and the coming dates. */
export function hijriPage(locale: Locale, now: Date) {
  const text = (TEXT as Record<Locale, HijriText>)[locale];
  const words: HijriWords = {
    intl: LOCALE_INFO[locale].intl,
    fmt: text.fmt,
    monthNames: text.monthNames,
  };
  const events = nextEvents(noon(now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate()));
  const ramadan = events.find((e) => e.key === "ramadan")!;
  const fill = (s: string) =>
    s
      .replace("{ry}", formatNumber(locale, ramadan.date.getUTCFullYear()))
      .replace("{rh}", formatNumber(locale, ramadan.hijri.y))
      .replace("{date}", writeGregorian(words, ramadan.date));
  return {
    text,
    words,
    title: fill(text.title),
    description: fill(text.description),
    questions: [
      { q: fill(text.qRamadan), a: fill(text.aRamadan) },
      { q: text.qDiffer, a: text.aDiffer },
    ],
    events: events.map((e) => ({
      key: e.key,
      name: text.e[e.key],
      hijri: writeHijri(words, e.hijri),
      date: writeGregorian(words, e.date),
      iso: isoDay(e.date),
    })),
  };
}
