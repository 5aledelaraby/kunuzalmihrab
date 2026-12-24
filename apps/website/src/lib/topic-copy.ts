/**
 * What a topic page says besides the ayahs: its name in each language, its title and description in
 * the words people search with («آيات عن الصبر», "quran verses about patience"), and in Arabic the
 * short answers to «ما السورة التي تحدثت عن…» and «كم آية ورد فيها ذكر…». Everything is read from the
 * topic's list of ayahs (lib/topics.ts, lib/topics-more.ts); nothing is said about their meaning.
 * Languages other than Arabic and English are open to a native speaker's corrections.
 */
import { formatNumber, type Locale } from "@mihrab/i18n";
import { ayahCount, ayahWord } from "./count";
import { ayahByKey, surah as surahOf } from "./data";
import { surahName } from "./names";
import en from "./topic-copy/en.json";
import enMore from "./topic-copy/en-more.json";
import fr from "./topic-copy/fr.json";
import es from "./topic-copy/es.json";
import id from "./topic-copy/id.json";
import tr from "./topic-copy/tr.json";
import ur from "./topic-copy/ur.json";
import bn from "./topic-copy/bn.json";
import fa from "./topic-copy/fa.json";
import ms from "./topic-copy/ms.json";
import ru from "./topic-copy/ru.json";
import zh from "./topic-copy/zh.json";
import pt from "./topic-copy/pt.json";
import it from "./topic-copy/it.json";
import nl from "./topic-copy/nl.json";
import sq from "./topic-copy/sq.json";
import th from "./topic-copy/th.json";
import sw from "./topic-copy/sw.json";
import vi from "./topic-copy/vi.json";
import { TOPIC_CATEGORIES, TOPIC_CATEGORY, TOPICS, type TopicCategory } from "./topics";
import { MORE_TOPICS, WORD_COUNTS } from "./topics-more";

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

export interface TopicEntry {
  slug: string;
  /** The Arabic name; `topicName` gives the page's language. */
  ar: string;
  cat: TopicCategory;
  /** list: hand-picked ayahs; words: ayahs that hold the topic's words; passage: a story or a group of ayahs. */
  kind: "list" | "words" | "passage";
  total: number;
  /** In the order of the Mushaf, each once. */
  keys: string[];
}

const order = (key: string) => {
  const [s, a] = key.split(":").map(Number) as [number, number];
  return s * 1000 + a;
};
const sorted = (keys: string[]) =>
  [...new Set(keys)].filter((k) => ayahByKey.has(k)).sort((a, b) => order(a) - order(b));

const PICKED: TopicEntry[] = TOPICS.map((x) => ({
  slug: x.slug,
  ar: x.ar,
  cat: TOPIC_CATEGORY[x.slug] ?? "aqidah",
  kind: "list",
  total: x.keys.length,
  keys: sorted(x.keys),
}));
const BUILT: TopicEntry[] = MORE_TOPICS.map((x) => ({
  slug: x.slug,
  ar: x.ar,
  cat: x.cat,
  kind: x.kind,
  total: x.total,
  keys: sorted(x.keys),
}));

/** The topics a language has: Arabic and English have all of them, the others the hand-picked ones. */
export function topicsIn(locale: Locale): TopicEntry[] {
  return locale === "ar" || locale === "en" ? [...PICKED, ...BUILT] : PICKED;
}

/** A topic's name on its own and inside a sentence; the built topics' English is in en-more.json. */
type Names = { name: string; about: string };
const nameOf = (slug: string, locale: Exclude<Locale, "ar">): Names | undefined =>
  (COPY[locale].names as Record<string, Names>)[slug] ??
  (locale === "en" ? (enMore as Record<string, Names>)[slug] : undefined);

export function topicName(slug: string, locale: Locale): string {
  if (locale === "ar") return [...PICKED, ...BUILT].find((x) => x.slug === slug)?.ar ?? slug;
  return nameOf(slug, locale)?.name ?? slug;
}

export function topicGroup(id: TopicCategory, locale: Locale): string {
  return locale === "ar" ? TOPIC_CATEGORIES.find((c) => c.id === id)!.ar : COPY[locale].groups[id];
}

/** The words around the topic lists. */
export function topicWords(locale: Locale): {
  index: string;
  all: string;
  related: (group: string) => string;
  count: (n: number) => string;
  ofSurah: (full: string, name: string) => string;
} {
  if (locale === "ar")
    return {
      index: "مواضيع القرآن الكريم",
      all: "كل المواضيع ←",
      related: (group) => `مواضيع أخرى في ${group}`,
      count: (n) => `${ayahCount("ar", n)} مع التفسير`,
      ofSurah: (full) => `مواضيع في ${full}`,
    };
  const c = COPY[locale];
  return {
    index: c.index,
    all: c.all,
    related: () => c.related,
    count: (n) => c.count.replace("{count}", formatNumber(locale, n)),
    ofSurah: (full, name) => c.hTopics.replace("{full}", full).replace("{name}", name),
  };
}

export interface TopicCopy {
  title: string;
  description: string;
  answers: { q: string; a: string }[];
}

/** «الآيات ٩–٢٦», «الآية ٥», «الآيات ٣٦–٤٤ و٤٨»: the ayahs of one surah in a topic, runs joined. */
export function arabicRanges(list: number[]): string {
  const num = (v: number) => formatNumber("ar", v);
  const runs: [number, number][] = [];
  for (const a of list) {
    const run = runs[runs.length - 1];
    if (run && a === run[1] + 1) run[1] = a;
    else runs.push([a, a]);
  }
  const text = runs.map(([a, b]) => (a === b ? num(a) : `${num(a)}–${num(b)}`)).join(" و");
  if (list.length === 2) return `الآيتان ${num(list[0]!)} و${num(list[1]!)}`;
  return `${list.length === 1 ? "الآية" : "الآيات"} ${text}`;
}

/** Passages read as a wird: people look for them written out, «خواتيم سورة البقرة مكتوبة». */
const RECITED = new Set(["khawatim-albaqarah", "almuawwidhat", "awakhir-alhashr"]);

/** Names whose words change after «عن» (the nominative ending of a plural or of «ذو»). */
const AFTER_AN: [RegExp, string][] = [
  [/المنافقون/, "المنافقين"],
  [/وذو الكفل/, "وذي الكفل"],
  [/وذوو القربى/, "وذوي القربى"],
  [/^الشهداء أحياء عند ربهم$/, "الشهداء"],
  [/^آيات /, ""],
  [/: (التوراة والإنجيل والزبور)$/, " ($1)"],
  [/^(قصة الذبيح|المعوذات): .*$/, "$1"],
];
/** Passages named by themselves: «ما السورة التي تحدثت عن أول ما نزل» asks nothing. */
const NOT_ASKED = new Set(["almuawwidhat", "awwal-ma-nazal", "asma-allah-alhusna"]);

/** Short questions people ask that the ayahs of a topic answer by themselves, each with its place. */
const ALSO_ASKED: Record<string, TopicCopy["answers"]> = {
  alkutub: [
    {
      q: "ما الكتاب الذي أُنزل على موسى عليه السلام؟",
      a: "التوراة، كما في التفسير الميسّر للآية ٣ من سورة آل عمران والآية ٤٣ من سورة القصص.",
    },
    { q: "على من أُنزل الإنجيل؟", a: "على عيسى عليه السلام، كما في الآية ٤٦ من سورة المائدة." },
    {
      q: "على من أُنزل الزبور؟",
      a: "على داود عليه السلام، كما في الآية ١٦٣ من سورة النساء والآية ٥٥ من سورة الإسراء.",
    },
  ],
};

const TIMES = new Intl.PluralRules("ar");
function times(n: number): string {
  const form = TIMES.select(n);
  const num = formatNumber("ar", n);
  return form === "one"
    ? "مرة واحدة"
    : form === "two"
      ? "مرتين"
      : `${num} ${form === "few" ? "مرات" : "مرة"}`;
}

function arabicCopy(tp: TopicEntry, bySurah: Map<number, number[]>): TopicCopy {
  const num = (v: number) => formatNumber("ar", v);
  const n = tp.keys.length;
  const count = ayahCount("ar", n);
  const names = [...bySurah.keys()].map((s) => surahOf(s).nameArabic);
  const about = AFTER_AN.reduce((x, [from, to]) => x.replace(from, to), tp.ar).replace(/ في القرآن$/, "");
  const surahsText =
    names.length === 1
      ? `سورة ${names[0]!}`
      : names.length === 2
        ? `سورتي ${names[0]!} و${names[1]!}`
        : `سور ${names.slice(0, 6).join("، ")}`;
  const answers: TopicCopy["answers"] = [...(ALSO_ASKED[tp.slug] ?? [])];
  // «غزوة بدر», «قصة قارون»: a story is searched by its name; the rest by «آيات عن…».
  const story = tp.kind === "passage" || tp.ar.startsWith("قصة");

  if (story) {
    const places = [...bySurah].map(([s, list]) => `سورة ${surahOf(s).nameArabic} (${arabicRanges(list)})`);
    const one = names.length === 1;
    const inSurahs = names.map((x) => `سورة ${x}`).join(" و");
    // A name that already says its surah, or explains itself after a colon, is not lengthened.
    const title = RECITED.has(tp.slug)
      ? `${tp.ar.replace(/(:|$)/, " مكتوبة$1")}، مع التفسير والاستماع`
      : /سورة|:/.test(tp.ar)
        ? `${tp.ar}، الآيات مع التفسير`
        : names.length > 2
          ? `${about} في القرآن الكريم: الآيات والتفسير`
          : about.includes("القرآن")
            ? `${about}: ${inSurahs}، مع التفسير`
            : `${about} في القرآن الكريم: ${inSurahs}`;
    if (!tp.ar.includes("سورة") && !NOT_ASKED.has(tp.slug))
      answers.push({
        q: `${one ? "ما السورة التي تحدثت" : "ما السور التي تحدثت"} عن ${about}؟`,
        a: `${places.join("، و")}.`,
      });
    return {
      title,
      description: `${tp.ar.includes("سورة") ? tp.ar : `آيات ${about} في القرآن الكريم`}: ${count} من ${places.length <= 3 ? places.join(" و") : surahsText}، مع التفسير الميسّر لكل آية والاستماع إليها.`,
      answers,
    };
  }

  const call = about.startsWith("نداء");
  // «ورد فيها ذكر الصبر», «ورد فيها نداء «يا أيها الناس»».
  const mention = call ? about : `ذكر ${about}`;
  const counted = WORD_COUNTS[tp.slug];
  if (counted)
    answers.push({
      q: `كم مرة ورد ذكر ${about} في القرآن الكريم؟`,
      a: `ورد ذكر ${about} ${times(counted.times)} بكل صيغ الكلمة، في ${ayahCount("ar", counted.ayahs)}.`,
    });
  if (tp.kind === "words") {
    answers.push({
      q: `كم عدد آيات ${about} في القرآن الكريم؟`,
      a: `${ayahCount("ar", tp.total)} ورد ${tp.total === 2 ? "فيهما" : "فيها"} ${mention}، بحسب ألفاظ الموضوع في نص القرآن الكريم.`,
    });
    const places =
      names.length <= 2
        ? `في ${names.length === 1 ? surahsText : `سورتين: ${names.join(" و")}`}.`
        : `في ${num(names.length)} ${names.length <= 10 ? "سور" : "سورة"}: ${names.join("، ")}.`;
    answers.push({
      q: `في أي سور القرآن ورد ${mention}؟`,
      a: tp.total === n ? places : `في سور كثيرة، منها: ${names.join("، ")}.`,
    });
  } else {
    answers.push({
      q: `ما السور التي فيها آيات عن ${about}؟`,
      a: `من هذه السور: ${names.join("، ")}.`,
    });
  }
  const tail = "مع التفسير الميسّر لكل آية والاستماع إليها.";
  return {
    title: `آيات ${call ? "" : "عن "}${about} في القرآن الكريم`,
    description:
      tp.kind === "list"
        ? `آيات قرآنية عن ${about}: ${count} من ${surahsText}، مكتوبة بالرسم العثماني ${tail}`
        : tp.total > n
          ? `${num(n)} ${ayahWord(n)} مختارة من ${num(tp.total)} ${ayahWord(tp.total)} ورد فيها ${mention} في القرآن الكريم، من ${surahsText}، ${tail}`
          : `${count} ورد ${n === 2 ? "فيهما" : "فيها"} ${mention} في القرآن الكريم، من ${surahsText}، ${tail}`,
    answers,
  };
}

/** "9–26", "36–44 and 48": the ayahs of one surah in a topic, runs joined. */
function englishRanges(list: number[]): string {
  const runs: [number, number][] = [];
  for (const a of list) {
    const run = runs[runs.length - 1];
    if (run && a === run[1] + 1) run[1] = a;
    else runs.push([a, a]);
  }
  return englishList(runs.map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`)));
}
const englishList = (x: string[]) =>
  x.length < 2 ? x.join("") : `${x.slice(0, -1).join(", ")} and ${x[x.length - 1]!}`;
const verses = (n: number) => (n === 1 ? "1 verse" : `${n} verses`);

function englishCopy(tp: TopicEntry, bySurah: Map<number, number[]>): TopicCopy {
  const { name, about } = nameOf(tp.slug, "en")!;
  const n = tp.keys.length;
  const names = [...bySurah.keys()].map((s) => surahName(surahOf(s), "en"));
  const surahs = `${names.length === 1 ? "Surah" : "Surahs"} ${englishList(names)}`;
  const some =
    names.length > 4
      ? `surahs ${names.slice(0, 4).join(", ")} and others`
      : surahs.replace(/^Surahs/, "surahs");
  const tail = "in Arabic with English meaning and audio.";
  const answers: TopicCopy["answers"] = [];
  // As in Arabic: a story or a passage is searched by its name, the rest by "verses about…".
  if (tp.kind === "passage" || tp.ar.startsWith("قصة")) {
    const places = englishList(
      [...bySurah].map(([s, list]) => `Surah ${surahName(surahOf(s), "en")} (${englishRanges(list)})`),
    );
    const named = name.includes("Surah");
    if (!named && !NOT_ASKED.has(tp.slug))
      answers.push({
        q: names.length === 1 ? `Which surah speaks of ${about}?` : `Which surahs speak of ${about}?`,
        a: `${places}.`,
      });
    const long = `${name} in the Quran: ${surahs}`;
    return {
      title: named ? `${name}: ${verses(n)} with meaning` : long.length > 62 ? `${name} in the Quran` : long,
      description: named
        ? `${name} (${verses(n)}): ${tail.replace("in Arabic", "read them in Arabic")}`
        : `Where the Quran speaks of ${about}: ${names.length > 3 ? some : places}, ${verses(n)} ${tail}`,
      answers,
    };
  }
  const counted = WORD_COUNTS[tp.slug];
  if (counted)
    answers.push({
      q: `How many times does the Quran mention ${about}?`,
      a: `${counted.times === 1 ? "Once" : `${counted.times} times`} in all forms of the Arabic word, in ${verses(counted.ayahs)}.`,
    });
  if (tp.kind === "words")
    answers.push(
      {
        q: `How many verses of the Quran mention ${about}?`,
        a: `${verses(tp.total)}, counted by the topic's words in the Arabic text of the Quran.`,
      },
      {
        q: `Which surahs mention ${about}?`,
        a:
          tp.total === n
            ? `${names.length === 1 ? "Surah" : `${names.length} surahs:`} ${englishList(names)}.`
            : `Many surahs, among them ${englishList(names)}.`,
      },
    );
  else
    answers.push({ q: `Which surahs have verses about ${about}?`, a: `Among them: ${englishList(names)}.` });
  return {
    title: `Quran verses about ${about}`,
    description:
      tp.kind === "list"
        ? `${verses(n)} of the Quran about ${about}, from ${some}, ${tail}`
        : `${tp.total > n ? `${n} of the ${tp.total} verses` : verses(n)} of the Quran that mention ${about}, from ${some}, ${tail}`,
    answers,
  };
}

export function topicCopy(tp: TopicEntry, locale: Locale): TopicCopy {
  const bySurah = new Map<number, number[]>();
  for (const k of tp.keys) {
    const [s, a] = k.split(":").map(Number) as [number, number];
    bySurah.set(s, [...(bySurah.get(s) ?? []), a]);
  }
  if (locale === "ar") return arabicCopy(tp, bySurah);
  if (locale === "en") return englishCopy(tp, bySurah);
  const c = COPY[locale];
  const about = nameOf(tp.slug, locale)!.about;
  const names = [...bySurah.keys()].map((s) => surahName(surahOf(s), locale));
  const comma = locale === "zh" ? "、" : locale === "ur" || locale === "fa" ? "، " : ", ";
  const fill = (text: string) =>
    text
      .replaceAll("{about}", about)
      .replace("{count}", formatNumber(locale, tp.keys.length))
      .replace("{surahs}", names.slice(0, 4).join(comma))
      .replace(/^\p{L}/u, (x) => x.toLocaleUpperCase(locale));
  return { title: fill(c.title), description: fill(names.length > 4 ? c.desc : c.descAll), answers: [] };
}
