/**
 * The words around a Quranic story (lib/stories.ts): its name the way people ask for it, a title and
 * description for search results, and where in the Quran its ayahs are. Everything said here is
 * counted from the story's own list of ayahs.
 */
import { formatNumber } from "@mihrab/i18n";
import { ayahCount } from "./count";
import { surah as surahOf } from "./data";
import { STORIES, type Story } from "./stories";
import { arabicRanges, topicName, topicsIn } from "./topic-copy";

type StoryLocale = "ar" | "en";

/** What follows «قصة», and the way the question asks for it when that is different. */
const AR: Record<string, { of: string; ask?: string }> = {
  adam: { of: "آدم عليه السلام", ask: "سيدنا آدم" },
  nuh: { of: "نوح عليه السلام والطوفان", ask: "سيدنا نوح والطوفان" },
  "hud-ad": { of: "هود عليه السلام وقوم عاد", ask: "سيدنا هود وقوم عاد" },
  "salih-thamud": { of: "صالح عليه السلام وثمود والناقة", ask: "سيدنا صالح والناقة" },
  "ibrahim-fire": { of: "إبراهيم عليه السلام والنار", ask: "سيدنا إبراهيم والنار" },
  "ibrahim-kaba": { of: "إبراهيم عليه السلام وبناء الكعبة", ask: "بناء سيدنا إبراهيم الكعبة" },
  yusuf: { of: "يوسف عليه السلام", ask: "سيدنا يوسف" },
  "musa-firaun": { of: "موسى عليه السلام وفرعون", ask: "سيدنا موسى وفرعون" },
  "musa-khidr": { of: "موسى عليه السلام والخضر", ask: "سيدنا موسى والخضر" },
  "dawud-jalut": { of: "طالوت وجالوت وداود عليه السلام", ask: "طالوت وجالوت" },
  sulayman: { of: "سليمان عليه السلام والهدهد وملكة سبأ", ask: "سيدنا سليمان وملكة سبأ" },
  yunus: { of: "يونس عليه السلام في بطن الحوت", ask: "سيدنا يونس والحوت" },
  ayyub: { of: "أيوب عليه السلام", ask: "سيدنا أيوب" },
  isa: { of: "عيسى عليه السلام", ask: "سيدنا عيسى" },
  zakariya: { of: "زكريا ويحيى عليهما السلام", ask: "سيدنا زكريا وسيدنا يحيى" },
  maryam: { of: "مريم عليها السلام", ask: "السيدة مريم" },
  shuayb: { of: "شعيب عليه السلام وأصحاب الأيكة", ask: "سيدنا شعيب" },
  lut: { of: "لوط عليه السلام وقومه", ask: "سيدنا لوط وقومه" },
  dhulqarnayn: { of: "ذي القرنين ويأجوج ومأجوج" },
};

/** The names of the prophets as English-speaking Muslims search for them, with the Bible's form after. */
const EN: Record<string, string> = {
  adam: "Prophet Adam",
  nuh: "Prophet Nuh (Noah) and the flood",
  "hud-ad": "Prophet Hud and the people of Ad",
  "salih-thamud": "Prophet Salih, Thamud and the she-camel",
  "ibrahim-fire": "Prophet Ibrahim (Abraham) and the fire",
  "ibrahim-kaba": "Prophet Ibrahim (Abraham) and the Kaaba",
  yusuf: "Prophet Yusuf (Joseph)",
  "musa-firaun": "Prophet Musa (Moses) and Pharaoh",
  "musa-khidr": "Musa (Moses) and al-Khidr",
  "dawud-jalut": "Talut, Jalut and Dawud (David and Goliath)",
  sulayman: "Prophet Sulayman (Solomon) and the Queen of Sheba",
  yunus: "Prophet Yunus (Jonah) and the whale",
  ayyub: "Prophet Ayyub (Job)",
  isa: "Prophet Isa (Jesus)",
  zakariya: "Zakariya and Yahya (Zechariah and John)",
  maryam: "Maryam (Mary)",
  "qabil-habil": "Qabil and Habil (Cain and Abel)",
  kahf: "the people of the cave (Ashab al-Kahf)",
  qarun: "Qarun (Korah)",
  shuayb: "Prophet Shuayb and the people of the thicket",
  lut: "Prophet Lut (Lot) and his people",
  fil: "the people of the elephant (Ashab al-Fil)",
  ukhdud: "the people of the trench (Ashab al-Ukhdud)",
  dhulqarnayn: "Dhul-Qarnayn, Yajuj and Majuj (Gog and Magog)",
};

const isBattle = (s: Story) => s.cat === "ghazawat";

/** «قصة يوسف عليه السلام», "The story of Prophet Yusuf (Joseph)"; a battle goes by its own name. */
export function storyTitle(s: Story, locale: StoryLocale): string {
  if (locale === "ar") return isBattle(s) ? s.ar : `قصة ${AR[s.id]?.of ?? s.ar}`;
  if (isBattle(s)) return s.en;
  return `The story of ${EN[s.id] ?? s.en.replace(/^The /, "the ")}`;
}

/** The ayahs of a story, surah by surah, in the story's own order. */
function parts(s: Story): [number, number[]][] {
  const out = new Map<number, number[]>();
  for (const key of s.keys) {
    const [surah, ayah] = key.split(":").map(Number) as [number, number];
    out.set(surah, [...(out.get(surah) ?? []), ayah]);
  }
  return [...out];
}

/** The topic that gathers every ayah where the same prophet or people is named (Arabic only). */
const TOPIC: Record<string, string> = {
  adam: "adam",
  nuh: "nuh",
  "hud-ad": "ad-wathamud",
  "salih-thamud": "salih",
  "ibrahim-fire": "ibrahim",
  "ibrahim-kaba": "ibrahim",
  yusuf: "yusuf",
  "musa-firaun": "musa",
  "musa-khidr": "musa",
  "dawud-jalut": "dawud",
  sulayman: "sulayman",
  yunus: "yunus",
  ayyub: "ayyub",
  isa: "isa",
  zakariya: "zakariyya-yahya",
  maryam: "maryam",
  shuayb: "shuayb",
  lut: "lut",
  qarun: "qarun",
};

export function topicOfStory(s: Story): { slug: string; name: string; count: string } | undefined {
  const topic = topicsIn("ar").find((x) => x.slug === TOPIC[s.id]);
  return (
    topic && {
      slug: topic.slug,
      name: topicName(topic.slug, "ar"),
      count: ayahCount("ar", topic.keys.length),
    }
  );
}

export interface StoryCopy {
  title: string;
  heading: string;
  description: string;
  answers: { q: string; a: string }[];
}

export function storyCopy(s: Story, locale: StoryLocale): StoryCopy {
  const list = parts(s);
  const heading = storyTitle(s, locale);
  const count = ayahCount(locale, s.keys.length);
  if (locale === "ar") {
    const names = list.map(([n]) => surahOf(n).nameArabic);
    const where = `${["سورة", "سورتي"][names.length - 1] ?? "سور"} ${names.join(" و")}`;
    const each = list.map(([n, a]) => `سورة ${surahOf(n).nameArabic} (${arabicRanges(a)})`).join("، و");
    const ask = AR[s.id]?.ask ?? AR[s.id]?.of ?? s.ar;
    return {
      heading: `${heading} في القرآن الكريم`,
      title: isBattle(s)
        ? `${heading} في القرآن الكريم: الآيات مع التفسير`
        : `${heading} من القرآن الكريم مع التفسير`,
      description: `${heading} كما وردت في القرآن الكريم: ${count} من ${where}، مكتوبة بالتشكيل، مع التفسير الميسّر لكل آية والاستماع إليها.`,
      answers: [
        {
          q: `في أي سورة ${isBattle(s) ? "وردت آيات" : "وردت قصة"} ${ask}؟`,
          a: s.keys.length === 1 ? `في ${each}.` : `الآيات المجموعة في هذه الصفحة من ${each}.`,
        },
      ],
    };
  }
  const names = list.map(([n]) => surahOf(n).nameSimple);
  const each = list
    .map(([n, a]) => {
      const last = a[a.length - 1]!;
      return `Surah ${surahOf(n).nameSimple} (${n}:${a[0]}${last === a[0] ? "" : `–${last}`})`;
    })
    .join(", ");
  const plain = heading.replace(/^The /, "the ");
  return {
    heading: `${heading} in the Quran`,
    title: `${heading} in the Quran, with tafsir`,
    description: `${heading} as the Quran tells it: ${formatNumber("en", s.keys.length)} ${s.keys.length === 1 ? "verse" : "verses"} from Surah ${names.join(", ")} in Arabic, with translation, tafsir and recitation.`,
    answers: [
      {
        q: `Which surah ${isBattle(s) ? "speaks of" : "tells"} ${plain}?`,
        a: s.keys.length === 1 ? `${each}.` : `The verses on this page are from ${each}.`,
      },
    ],
  };
}

/** The other stories, the ones of the same kind after this one first, so that every story is linked. */
export function otherStories(s: Story, limit = 10): Story[] {
  const all = STORIES.filter((x) => x.published);
  const same = all.filter((x) => x.cat === s.cat);
  const at = same.indexOf(s);
  return [...same.slice(at + 1), ...same.slice(0, at), ...all.filter((x) => x.cat !== s.cat)].slice(0, limit);
}
