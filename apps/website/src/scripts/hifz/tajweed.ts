/**
 * The tajweed rules present in an ayah (Quran Foundation's tajweed-coloured Uthmani text), word by
 * word, with a short description of each rule, so the reader can see them, tap a word to hear how
 * the reciter says it, and compare with their own recitation. These are the standard short
 * definitions of the rules as quran.com colours them; judging one's tajweed stays with a teacher.
 */
import { qget, tajweedNodes } from "../../lib/qcom";
import { textOfHtml } from "../../lib/html-text";

export interface Rule {
  ar: string;
  en: string;
  dAr: string;
  dEn: string;
}
export const RULES: Record<string, Rule> = {
  madda_necessary: {
    ar: "المد اللازم",
    en: "Necessary prolongation",
    dAr: "حرف مد بعده سكون أصلي: يُمد ست حركات.",
    dEn: "A long vowel followed by a permanent sukun: six counts.",
  },
  madda_obligatory: {
    ar: "المد الواجب المتصل",
    en: "Obligatory prolongation (muttasil)",
    dAr: "حرف مد بعده همزة في الكلمة نفسها: يُمد أربع أو خمس حركات.",
    dEn: "A long vowel followed by a hamza in the same word: four or five counts.",
  },
  madda_permissible: {
    ar: "المد الجائز",
    en: "Permissible prolongation",
    dAr: "يجوز فيه القصر والتوسط والطول (حركتان أو أربع أو ست) بحسب نوعه، كالمنفصل والعارض للسكون.",
    dEn: "Two, four or six counts depending on its kind, such as munfasil or a pause on the word.",
  },
  madda_normal: {
    ar: "المد الطبيعي",
    en: "Natural prolongation",
    dAr: "يُمد بمقدار حركتين.",
    dEn: "Two counts.",
  },
  ghunnah: {
    ar: "الغنة",
    en: "Ghunnah (nasal sound)",
    dAr: "صوت من الخيشوم في النون والميم المشددتين، مقداره حركتان.",
    dEn: "A nasal sound on a doubled nun or mim, two counts long.",
  },
  ikhafa: {
    ar: "الإخفاء",
    en: "Ikhfa (hiding)",
    dAr: "النون الساكنة أو التنوين قبل أحد حروف الإخفاء: تُخفى مع غنة.",
    dEn: "Nun sakinah or tanwin before a letter of ikhfa: hidden, with ghunnah.",
  },
  ikhafa_shafawi: {
    ar: "الإخفاء الشفوي",
    en: "Labial ikhfa",
    dAr: "الميم الساكنة قبل الباء: تُخفى مع غنة.",
    dEn: "Mim sakinah before ba: hidden, with ghunnah.",
  },
  iqlab: {
    ar: "الإقلاب",
    en: "Iqlab (conversion)",
    dAr: "النون الساكنة أو التنوين قبل الباء: تُقلب ميمًا مخفاة مع غنة.",
    dEn: "Nun sakinah or tanwin before ba: turned into a hidden mim, with ghunnah.",
  },
  idgham_ghunnah: {
    ar: "الإدغام بغنة",
    en: "Idgham with ghunnah",
    dAr: "النون الساكنة أو التنوين قبل (ي، ن، م، و): تُدغم مع غنة.",
    dEn: "Nun sakinah or tanwin before ya, nun, mim or waw: merged, with ghunnah.",
  },
  idgham_wo_ghunnah: {
    ar: "الإدغام بلا غنة",
    en: "Idgham without ghunnah",
    dAr: "النون الساكنة أو التنوين قبل اللام أو الراء: تُدغم بلا غنة.",
    dEn: "Nun sakinah or tanwin before lam or ra: merged, without ghunnah.",
  },
  idgham_shafawi: {
    ar: "الإدغام الشفوي",
    en: "Labial idgham",
    dAr: "الميم الساكنة قبل الميم: تُدغم مع غنة.",
    dEn: "Mim sakinah before mim: merged, with ghunnah.",
  },
  idgham_mutajanisayn: {
    ar: "إدغام المتجانسين",
    en: "Idgham of letters of one articulation",
    dAr: "حرفان اتفقا في المخرج واختلفا في الصفة: يُدغم الأول في الثاني.",
    dEn: "Two letters from one point of articulation: the first merges into the second.",
  },
  idgham_mutaqaribayn: {
    ar: "إدغام المتقاربين",
    en: "Idgham of close letters",
    dAr: "حرفان تقاربا مخرجًا أو صفة: يُدغم الأول في الثاني.",
    dEn: "Two letters close in articulation: the first merges into the second.",
  },
  qalaqah: {
    ar: "القلقلة",
    en: "Qalqalah (echo)",
    dAr: "حروف «قطب جد» إذا سكنت: يُنطق الحرف بنبرة واضحة.",
    dEn: "The letters qaf, ta, ba, jim, dal when silent: pronounced with a slight echo.",
  },
  laam_shamsiyah: {
    ar: "اللام الشمسية",
    en: "Silent lam (shamsiyyah)",
    dAr: "تُكتب ولا تُنطق، ويُشدَّد الحرف الذي بعدها.",
    dEn: "Written but not pronounced; the next letter is doubled.",
  },
  ham_wasl: {
    ar: "همزة الوصل",
    en: "Hamzat al-wasl",
    dAr: "تُنطق إذا بدأت بها، وتسقط إذا وصلت الكلام بما قبلها.",
    dEn: "Pronounced when you start with it, dropped when joined to what comes before.",
  },
  slnt: {
    ar: "حرف لا يُنطق",
    en: "Silent letter",
    dAr: "حرف مكتوب لا يُنطق عند القراءة.",
    dEn: "Written but not read.",
  },
};
/** Quran Foundation also writes «ikhfa» for the same rules. */
const ALIAS: Record<string, string> = { ikhfa: "ikhafa", ikhfa_shafawi: "ikhafa_shafawi" };

export interface TajweedWord {
  nodes: Node[];
  rules: string[];
  text: string;
}

const cache = new Map<string, Promise<string | null>>();
export function tajweedHtml(key: string): Promise<string | null> {
  if (!cache.has(key))
    cache.set(
      key,
      qget<{ verse: { text_uthmani_tajweed?: string } }>(`/verses/by_key/${key}?fields=text_uthmani_tajweed`)
        .then((v) => v.verse.text_uthmani_tajweed ?? null)
        .catch(() => {
          cache.delete(key);
          return null;
        }),
    );
  return cache.get(key)!;
}

/** Splits the tajweed text into words (spaces inside tags do not count; the ayah number is dropped). */
function splitWords(html: string): string[] {
  const clean = html.replace(/<span class=end>[^<]*<\/span>/g, "").trim();
  const out: string[] = [];
  let cur = "";
  let inTag = false;
  let open = 0;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i]!;
    if (c === "<") {
      inTag = true;
      if (clean[i + 1] === "/") open--;
      else open++;
    }
    if (c === ">") inTag = false;
    if (c === " " && !inTag && open === 0) {
      if (cur) out.push(cur);
      cur = "";
      continue;
    }
    cur += c;
  }
  if (cur) out.push(cur);
  return out;
}

/** A chunk's text without its tags (and without any bracket of a broken tag). */
const textOf = (html: string) => textOfHtml(html);

/** The ayah's words with their tajweed colours and rules; null when the words cannot be matched. */
export function tajweedWords(html: string, wordCount: number): TajweedWord[] | null {
  const chunks = splitWords(html).filter((c) => textOf(c).replace(/[ۖ-ۭ\s]/g, ""));
  if (chunks.length !== wordCount) return null;
  return chunks.map((c) => {
    const rules = [...new Set([...c.matchAll(/class=([a-z_]+)/g)].map((m) => ALIAS[m[1]!] ?? m[1]!))].filter(
      (r) => RULES[r],
    );
    return { nodes: tajweedNodes(c), rules, text: textOf(c) };
  });
}

/** The rules of an ayah, most important first, each with the words that carry it. */
export function rulesOf(words: TajweedWord[]): { rule: string; words: number[] }[] {
  const order = Object.keys(RULES);
  const by = new Map<string, number[]>();
  words.forEach((w, i) => w.rules.forEach((r) => by.set(r, [...(by.get(r) ?? []), i])));
  return [...by]
    .sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]))
    .map(([rule, ws]) => ({ rule, words: ws }));
}
