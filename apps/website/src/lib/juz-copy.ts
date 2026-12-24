/**
 * The words of a juz page and of the list of the 30 juz: titles and descriptions for search results,
 * the heading and the pager. Where a juz starts and ends comes from the Quran data. The 17 languages
 * besides Arabic and English are in juz-copy.json, written by AI and open to a native speaker's
 * corrections, like the interface words.
 */
import { formatNumber, t, type Locale } from "@mihrab/i18n";
import { ayahs, surah as surahOf } from "./data";
import COPY from "./juz-copy.json";
import { surahName } from "./names";
import { arabicOrdinal } from "./ordinal";

type Copy = (typeof COPY)["fr"];
const copyOf = (locale: Locale): Copy | undefined => (COPY as Partial<Record<Locale, Copy>>)[locale];

/** The well-known names of the last three juz. */
const NICK: Record<number, { ar: string; en: string; key: "n28" | "n29" | "n30" }> = {
  28: { ar: "جزء قد سمع", en: "Juz Qad Sami'a", key: "n28" },
  29: { ar: "جزء تبارك", en: "Juz Tabarak", key: "n29" },
  30: { ar: "جزء عمّ", en: "Juz 'Amma", key: "n30" },
};

export interface JuzCopy {
  heading: string;
  title: string;
  description: string;
  prev: string;
  next: string;
  /** The heading of the list of the juz's surahs. */
  surahs: string;
}

/** The surahs of a juz in order, each with the ayahs of it that fall in the juz. */
export function juzSurahs(n: number): { surah: number; from: number; to: number }[] {
  const list: { surah: number; from: number; to: number }[] = [];
  for (const a of ayahs) {
    if (a.juz !== n) continue;
    const last = list[list.length - 1];
    if (last?.surah === a.surah) last.to = a.ayah;
    else list.push({ surah: a.surah, from: a.ayah, to: a.ayah });
  }
  return list;
}

export function juzCopy(locale: Locale, n: number): JuzCopy {
  const num = (v: number) => formatNumber(locale, v);
  const verses = ayahs.filter((a) => a.juz === n);
  const first = verses[0]!;
  const last = verses[verses.length - 1]!;
  const start = surahName(surahOf(first.surah), locale);
  const end = surahName(surahOf(last.surah), locale);
  const pages = `${num(first.page)}–${num(last.page)}`;
  const known = NICK[n];
  const pager = { prev: t(locale, "quran.prevJuz"), next: t(locale, "quran.nextJuz") };

  if (locale === "ar") {
    const nick = known?.ar;
    return {
      ...pager,
      surahs: `سور ${nick ?? `الجزء ${num(n)}`} بالترتيب`,
      heading: `الجزء ${num(n)}${nick ? ` (${nick})` : ""}`,
      title: nick
        ? `${nick} مكتوب كامل: الجزء ${arabicOrdinal(n)} من القرآن`
        : `الجزء ${arabicOrdinal(n)} من القرآن مكتوب كامل (الجزء ${num(n)})`,
      description: `الجزء ${arabicOrdinal(n)}${nick ? ` (${nick})` : ""} من القرآن الكريم مكتوب كاملًا: من سورة ${start} الآية ${num(first.ayah)} إلى سورة ${end} الآية ${num(last.ayah)}، الصفحات ${pages}، مع التفسير والاستماع.`,
    };
  }
  const c = copyOf(locale);
  if (!c) {
    const nick = known ? ` (${known.en})` : "";
    return {
      ...pager,
      surahs: `Surahs in juz ${n}`,
      heading: `Juz ${n}${nick}`,
      title: `Juz ${n}${nick} of the Quran: read and listen in full`,
      description: `Juz ${n}${nick} of the Quran in full: Surah ${start} ${first.ayah} to Surah ${end} ${last.ayah}, pages ${pages} of the Mushaf, in Arabic with translation and recitation.`,
    };
  }
  const nick = known ? c[known.key] : "";
  const vars: Record<string, string> = {
    n: num(n),
    nick,
    start,
    end,
    sa: num(first.ayah),
    ea: num(last.ayah),
    pages,
  };
  const fill = (text: string) => text.replace(/\{(\w+)\}/g, (m, key: string) => vars[key] ?? m);
  return {
    heading: `${fill(c.full)}${nick ? ` (${nick})` : ""}`,
    title: fill(nick ? c.nick : c.title),
    description: fill(c.desc),
    prev: c.prev,
    next: c.next,
    surahs: fill(c.surahs),
  };
}

export function juzListCopy(locale: Locale): { title: string; description: string; quarters: string } {
  if (locale === "ar")
    return {
      title: "أجزاء القرآن الكريم الثلاثون وأحزابه الستون",
      description:
        "أجزاء القرآن الكريم الثلاثون وأحزابه الستون وأرباع كل حزب: من أي سورة وآية يبدأ كل منها، مع رابط لقراءة الجزء أو الحزب كاملًا مكتوبًا مع التفسير والاستماع.",
      quarters: t(locale, "quran.hizbQuarters"),
    };
  const c = copyOf(locale);
  return c
    ? { title: c.indexTitle, description: c.indexDesc, quarters: c.quarters }
    : {
        title: "The 30 juz and 60 hizb of the Quran",
        description:
          "Where each juz, hizb and quarter of the Quran begins: the surah and ayah of all 30 juz and 60 hizb, with a link to read each one in full with recitation.",
        quarters: t(locale, "quran.hizbQuarters"),
      };
}
