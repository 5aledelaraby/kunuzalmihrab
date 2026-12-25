/**
 * The words of a surah's page that search results and readers see besides the Quran text: the title,
 * one or two sentences about the surah, and short answers to what people ask about it (how many
 * ayahs, which juz and pages, Makki or Madani, its number). Every number comes from the Quran data;
 * nothing here is commentary. Arabic is written below because its grammar changes with the number;
 * the other languages are one file each in surah-copy/, open to a native speaker's corrections.
 */
import { formatNumber, t, type Locale } from "@mihrab/i18n";
import { ayahCount } from "./count";
import { ayahsOfSurah, surah as surahOf } from "./data";
import { surahName } from "./names";
import { arabicOrdinal } from "./ordinal";
import { hasMerit } from "./surah-hadith";
import en from "./surah-copy/en.json";
import fr from "./surah-copy/fr.json";
import es from "./surah-copy/es.json";
import id from "./surah-copy/id.json";
import tr from "./surah-copy/tr.json";
import ur from "./surah-copy/ur.json";
import bn from "./surah-copy/bn.json";
import fa from "./surah-copy/fa.json";
import ms from "./surah-copy/ms.json";
import ru from "./surah-copy/ru.json";
import zh from "./surah-copy/zh.json";
import pt from "./surah-copy/pt.json";
import it from "./surah-copy/it.json";
import nl from "./surah-copy/nl.json";
import sq from "./surah-copy/sq.json";
import th from "./surah-copy/th.json";
import sw from "./surah-copy/sw.json";
import vi from "./surah-copy/vi.json";

type Copy = typeof en;
const COPY: Record<Exclude<Locale, "ar">, Copy> = {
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

/** The names people use for the last parts of the Quran. */
const JUZ_NICK: Record<number, string> = { 28: "جزء قد سمع", 29: "جزء تبارك", 30: "جزء عمّ" };

export interface SurahAnswer {
  q: string;
  a: string;
}
export interface SurahCopy {
  /** «سورة الملك», "Surah Al-Mulk", "Mülk Suresi"… */
  full: string;
  title: string;
  description: string;
  heading: string;
  answers: SurahAnswer[];
  juz: number[];
  hizb: number[];
}

const unique = (list: number[]) => [...new Set(list)];

/** «في الجزء الثاني عشر», «في الجزأين الثاني عشر والثالث عشر», «في الأجزاء من الأول إلى الثالث». */
function arabicPlaces(list: number[], one: string, two: string, many: string): string {
  const word = (n: number) => arabicOrdinal(n).replace(/ون$/, "ين");
  const first = word(list[0]!);
  const last = word(list[list.length - 1]!);
  if (list.length === 1) return `${one} ${first}`;
  return list.length === 2 ? `${two} ${first} و${last}` : `${many} من ${first} إلى ${last}`;
}

/** «pages 604» reads wrong for a surah on one page: the word for several pages, and for one. */
const ONE_PAGE: Partial<Record<Locale, [string, string]>> = {
  en: ["pages", "page"],
  fr: ["pages", "page"],
  es: ["páginas", "página"],
  pt: ["páginas", "página"],
  it: ["pagine", "pagina"],
  nl: ["pagina's", "pagina"],
  sq: ["faqet", "faqja"],
  sw: ["kurasa", "ukurasa"],
  ru: ["страницы", "страница"],
  ur: ["صفحات", "صفحہ"],
};
/** Changes the word itself, never the {pages} the number goes into. */
const singlePage = (text: string, [several, single]: [string, string]) =>
  text.replace(new RegExp(`(?<!\\{)${several}`, "i"), (word) =>
    word === several ? single : single.charAt(0).toUpperCase() + single.slice(1),
  );

export function surahCopy(locale: Locale, n: number): SurahCopy {
  const s = surahOf(n);
  const ayahs = ayahsOfSurah(n);
  const num = (v: number) => formatNumber(locale, v);
  const juz = unique(ayahs.map((a) => a.juz));
  const hizb = unique(ayahs.map((a) => a.hizb));
  const sajdah = ayahs.filter((a) => a.sajdah).map((a) => num(a.ayah));
  const makki = s.revelationPlace === "makkah";
  const name = surahName(s, locale);
  const range = (first: number, last: number) => (first === last ? num(first) : `${num(first)}–${num(last)}`);
  const pages = range(s.pages[0], s.pages[1]);
  const prev = n > 1 ? surahName(surahOf(n - 1), locale) : "";
  const next = n < 114 ? surahName(surahOf(n + 1), locale) : "";

  if (locale === "ar") {
    const place = makki ? "مكية" : "مدنية";
    const count = ayahCount("ar", s.versesCount);
    const onPages =
      s.pages[0] === s.pages[1]
        ? `في الصفحة ${pages}`
        : `من الصفحة ${num(s.pages[0])} إلى الصفحة ${num(s.pages[1])}`;
    const nick = juz.length === 1 && JUZ_NICK[juz[0]!] ? ` (${JUZ_NICK[juz[0]!]})` : "";
    const around = [prev && `قبلها سورة ${prev}`, next && `وبعدها سورة ${next}`].filter(Boolean).join(" ");
    return {
      full: `سورة ${name}`,
      title: `سورة ${name} مكتوبة كاملة بالتشكيل مع التفسير والاستماع`,
      description: `اقرأ سورة ${name} مكتوبة كاملة برسم المصحف: ${count}، ${place}، ${onPages}، ${hasMerit(n) ? "وفضلها من الحديث، " : ""}مع التفسير الميسّر وتفاسير ابن كثير والسعدي والطبري، واستمع إليها بأصوات أشهر القرّاء مع تتبّع الآيات.`,
      heading: `أسئلة عن سورة ${name}`,
      answers: [
        { q: `كم عدد آيات سورة ${name}؟`, a: `عدد آيات سورة ${name} ${count}.` },
        {
          q: `سورة ${name} في أي جزء وأي صفحة؟`,
          a: `سورة ${name} في ${arabicPlaces(juz, "الجزء", "الجزأين", "الأجزاء")}${nick}، وفي ${arabicPlaces(hizb, "الحزب", "الحزبين", "الأحزاب")}، ${onPages} من مصحف المدينة.`,
        },
        {
          q: `هل سورة ${name} مكية أم مدنية؟`,
          a: `سورة ${name} ${place}، وترتيبها في النزول ${num(s.revelationOrder)}.`,
        },
        {
          q: `ما ترتيب سورة ${name} في المصحف؟`,
          a: `سورة ${name} هي السورة رقم ${num(n)} في المصحف من ${num(114)} سورة، ${around.replace(/^و/, "")}.`,
        },
        ...(sajdah.length > 0
          ? [{ q: `هل في سورة ${name} سجدة تلاوة؟`, a: `نعم، موضع السجدة في الآية ${sajdah.join("، ")}.` }]
          : []),
        {
          q: `كيف أقرأ سورة ${name} مكتوبة بخط كبير؟`,
          a: `افتح «${t("ar", "reader.settings")}» أعلى السورة واضغط «${t("ar", "reader.larger")}»، والسورة مكتوبة كاملة بالتشكيل برسم المصحف.`,
        },
      ],
      juz,
      hizb,
    };
  }

  const copy = COPY[locale];
  const vars: Record<string, string> = {
    name,
    n: num(n),
    count: num(s.versesCount),
    place: makki ? copy.mk : copy.md,
    pages,
    juz: range(juz[0]!, juz[juz.length - 1]!),
    hizb: range(hizb[0]!, hizb[hizb.length - 1]!),
    order: num(s.revelationOrder),
    prev,
    next,
    ayahs: sajdah.join(", "),
    settings: t(locale, "reader.settings"),
    larger: t(locale, "reader.larger"),
  };
  const one = s.pages[0] === s.pages[1] ? ONE_PAGE[locale] : undefined;
  const fill = (text: string) =>
    (one && text.includes("{pages}") ? singlePage(text, one) : text).replace(
      /\{(\w+)\}/g,
      (m, key: string) => vars[key] ?? m,
    );
  const full = fill(copy.full);
  vars["full"] = full;
  return {
    full,
    title: fill(copy.title),
    description: fill(copy.desc),
    heading: fill(copy.h),
    answers: [
      { q: fill(copy.qCount), a: fill(copy.aCount) },
      { q: fill(copy.qWhere), a: fill(copy.aWhere) },
      { q: fill(copy.qPlace), a: fill(copy.aPlace) },
      {
        q: fill(copy.qNumber),
        a: [copy.aNumber, prev && copy.prev, next && copy.next].filter(Boolean).map(fill).join(" "),
      },
      ...(sajdah.length > 0 ? [{ q: fill(copy.qSajdah), a: fill(copy.aSajdah) }] : []),
      { q: fill(copy.qBig), a: fill(copy.aBig) },
    ],
    juz,
    hizb,
  };
}
