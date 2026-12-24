import type { Locale } from "@mihrab/i18n";
import type { Reciter } from "@mihrab/audio/dataset";
import { formatNumber } from "@mihrab/i18n";
import { riwayahById, surah as surahOf } from "./data";
import { surahName } from "./names";

/** One sentence about the list of reciters, in every language. */
const DIRECTORY: Record<Locale, string> = {
  ar: "دليل {count} قارئًا للقرآن الكريم، مع التلاوات والروايات والسور المتاحة للاستماع.",
  en: "Browse {count} Quran reciters, their recitation styles and the surahs available to listen to.",
  fr: "Découvrez {count} récitateurs du Coran, leurs lectures et les sourates disponibles à l'écoute.",
  es: "Explora {count} recitadores del Corán, sus lecturas y las suras disponibles para escuchar.",
  id: "Jelajahi {count} qari Al-Qur'an, ragam bacaan, dan surah yang tersedia untuk didengarkan.",
  tr: "{count} Kur'an okuyucusunu, kıraatlerini ve dinlenebilen sureleri keşfedin.",
  ur: "{count} قراء کی فہرست، ان کی تلاوتیں اور دستیاب سورتیں سنیں۔",
  bn: "{count} জন কুরআন তিলাওয়াতকারী, তাঁদের তিলাওয়াতের ধরন এবং শোনার জন্য উপলভ্য সূরা দেখুন।",
  fa: "فهرست {count} قاری قرآن، قرائت‌های آنان و سوره‌های در دسترس برای شنیدن.",
  ms: "Terokai {count} qari Al-Quran, bacaan mereka dan surah yang tersedia untuk didengar.",
  ru: "Список из {count} чтецов Корана, варианты чтения и доступные для прослушивания суры.",
  zh: "浏览{count}位《古兰经》诵读者、诵读方式及可收听的章节。",
  pt: "Conheça {count} recitadores do Alcorão, suas leituras e as suratas disponíveis para ouvir.",
  it: "Scopri {count} recitatori del Corano, le loro letture e le sure disponibili da ascoltare.",
  nl: "Bekijk {count} Koranrecitatoren, hun recitaties en de beschikbare soera's om te beluisteren.",
  sq: "Shfletoni {count} recitues të Kuranit, leximet e tyre dhe suret e disponueshme për dëgjim.",
  th: "รายชื่อผู้อ่านอัลกุรอาน {count} คน พร้อมรูปแบบการอ่านและซูเราะห์ที่เปิดให้ฟัง",
  sw: "Tazama wasomaji {count} wa Qurani, mitindo yao ya usomaji na sura zinazopatikana kusikilizwa.",
  vi: "Khám phá {count} người đọc Kinh Qur'an, các lối đọc và những surah có thể nghe.",
};

export function reciterDirectoryDescription(locale: Locale, count: string): string {
  return DIRECTORY[locale].replace("{count}", count);
}

/** Reciter and riwayah pages exist in Arabic and English. */
type PageLocale = "ar" | "en";

const tidy = (text: string) => text.replace(/\s+/g, " ").trim();

/** "Rewayat Warsh A'n Nafi'" is how the dataset spells it; people write and search "Warsh from Nafi'". */
export function riwayahLabel(id: number, locale: PageLocale): string {
  const w = riwayahById.get(id);
  if (locale === "ar") return tidy(w?.nameAr ?? "");
  return tidy(w?.nameEn ?? w?.nameAr ?? "")
    .replace(/^Rewayat /, "")
    .replace(" A'n ", " from ")
    .replace(" Men Tariq ", " by way of ");
}

/** The dataset files two styles of recording (المصحف المعلم، المصحف المجود) among the riwayat. */
const isRiwayah = (id: number) => !/^المصحف/.test(riwayahById.get(id)?.nameAr ?? "المصحف");

const WELL_KNOWN = [36, 18, 55, 67, 1, 2, 112, 113, 114];

export interface ReciterCopy {
  title: string;
  description: string;
  answers: { q: string; a: string }[];
}

/**
 * What a reciter's page says about them: which riwayat, how many surahs, whether the Quran is whole.
 * All of it is read from the list of recordings; nothing is said about the person.
 */
export function reciterCopy(r: Reciter, locale: PageLocale): ReciterCopy {
  const num = (v: number) => formatNumber(locale, v);
  // The dataset carries a double space in some English names ("Mahmoud Ali  Albanna"); the name is
  // tidied here rather than in the locked dataset.
  const name = tidy((locale === "ar" ? r.nameAr : (r.nameEn ?? r.nameAr)) ?? "");
  const riwayatOf = (list: Reciter["recitations"]) =>
    [...new Set(list.map((m) => m.riwayahId))].filter(isRiwayah).map((id) => riwayahLabel(id, locale));
  const riwayat = riwayatOf(r.recitations);
  const whole = r.recitations.filter((m) => m.surahs.length === 114);
  const wholeRiwayat = riwayatOf(whole);
  const surahs = [...new Set(r.recitations.flatMap((m) => m.surahs))].sort((a, b) => a - b);
  const missing = Array.from({ length: 114 }, (_, i) => i + 1).filter((n) => !surahs.includes(n));
  const names = (list: number[]) =>
    list.map((n) => surahName(surahOf(n), locale)).join(locale === "ar" ? "، " : ", ");
  const some = names([...WELL_KNOWN.filter((n) => surahs.includes(n)), ...surahs].slice(0, 3));
  const answers: ReciterCopy["answers"] = [];

  if (locale === "ar") {
    // «القارئ ياسين», «شيخ أبو بكر الشاطري»: the title is not said twice.
    const who = /^(القارئ|شيخ|الشيخ) /.test(name) ? name : `القارئ ${name}`;
    let by = "";
    if (riwayat.length > 2) by = ` بـ${num(riwayat.length)} ${riwayat.length <= 10 ? "روايات" : "رواية"}`;
    else if (riwayat.length > 0) by = ` برواية ${riwayat.join(" و")}`;
    const count = `${num(surahs.length)} ${surahs.length <= 10 ? "سور" : "سورة"}`;
    let here = `المتاح هنا ${count}: ${names(surahs.slice(0, 30))}${surahs.length > 30 ? "، وغيرها" : ""}.`;
    if (whole.length)
      here = `نعم، ${num(114)} سورة كاملة${wholeRiwayat.length ? ` برواية ${wholeRiwayat.join("، و")}` : ""}.`;
    else if (missing.length <= 12) here = `المتاح هنا ${count}، وينقصه: ${names(missing)}.`;
    answers.push({ q: `هل القرآن الكريم كامل بصوت ${who}؟`, a: here });
    if (riwayat.length)
      answers.push({
        q: `بأي رواية يقرأ ${who}؟`,
        a: `التلاوات المتاحة هنا برواية ${riwayat.join("، و")}.`,
      });
    return {
      title: `${who}: ${whole.length ? "القرآن الكريم كاملًا بصوته" : "تلاوات القرآن الكريم"}، استماع مباشر`,
      description: whole.length
        ? `استمع إلى القرآن الكريم كاملًا (${num(114)} سورة) بصوت ${who}${by}، منه سور ${some}، استماع مباشر بلا تسجيل.`
        : `استمع إلى ${count} من القرآن الكريم بصوت ${who}${by}، منها ${some}، استماع مباشر بلا تسجيل.`,
      answers,
    };
  }

  let by = "";
  if (riwayat.length > 2) by = ` in ${num(riwayat.length)} riwayat`;
  else if (riwayat.length > 0) by = ` in the riwayah of ${riwayat.join(" and ")}`;
  let here = `${num(surahs.length)} surahs are here: ${names(surahs.slice(0, 30))}${surahs.length > 30 ? " and others" : ""}.`;
  if (whole.length)
    here = `Yes, all 114 surahs${wholeRiwayat.length ? `, in the riwayah of ${wholeRiwayat.join("; ")}` : ""}.`;
  else if (missing.length <= 12)
    here = `${num(surahs.length)} surahs are here; missing are ${names(missing)}.`;
  answers.push({ q: `Is the whole Quran by ${name} here?`, a: here });
  if (riwayat.length)
    answers.push({
      q: `Which riwayah does ${name} recite?`,
      a: `The recordings here are in the riwayah of ${riwayat.join("; ")}.`,
    });
  return {
    title: `${name}: ${whole.length ? "full Quran recitation" : "Quran recitation"}, listen online`,
    description: whole.length
      ? `Listen to the whole Quran (114 surahs) recited by ${name}${by}, including ${some}. Plays straight away, no account needed.`
      : `Listen to ${num(surahs.length)} surahs of the Quran recited by ${name}${by}, including ${some}. Plays straight away, no account needed.`,
    answers,
  };
}

export function riwayahSeo(
  locale: PageLocale,
  id: number,
  count: string,
): { title: string; description: string } {
  const name = riwayahLabel(id, locale);
  return locale === "ar"
    ? {
        title: isRiwayah(id) ? `القرآن الكريم برواية ${name}: القرّاء والاستماع` : `${name}: القرّاء والاستماع`,
        description: `استمع إلى القرآن الكريم ${isRiwayah(id) ? `برواية ${name}` : `(${name})`} بأصوات ${count} من القرّاء، ولكل قارئ سوره المتاحة للاستماع المباشر.`,
      }
    : {
        title: isRiwayah(id) ? `Quran in the riwayah of ${name}: reciters` : `${name}: reciters`,
        description: `Listen to the Quran ${isRiwayah(id) ? `in the riwayah of ${name}` : `(${name})`}, by ${count} reciters, each with the surahs you can play straight away.`,
      };
}
