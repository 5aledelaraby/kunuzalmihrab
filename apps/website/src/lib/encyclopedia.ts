/**
 * The encyclopedia: its topics (tools/books/topics.tsv), and for each one where the site and the
 * books speak of it. The chapters are found by tools/books/topics.py and kept in
 * data/books/topics.json; the hadith chapters come from the site's own collections by the same names.
 * Nothing is written about a topic here: a page quotes a book and leads to the sources.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ADHKAR_PAGES } from "./adhkar-pages";
import { BOOKS, SUBJECTS, type Book, type Subject } from "./books/catalog";
import { tidy } from "./books/format";
import { fold } from "./books/words";
import { COLLECTIONS } from "./hadith-books";
import { STORIES } from "./stories";
import { topicName } from "./topic-copy";
import { TOPICS as QURAN_TOPICS } from "./topics";
import { MORE_TOPICS } from "./topics-more";

const root = (() => {
  for (const up of [".", "../..", "..", "../../.."]) {
    const dir = join(process.cwd(), up);
    if (existsSync(join(dir, "tools/books/topics.tsv"))) return dir;
  }
  throw new Error("tools/books/topics.tsv not found");
})();
const table = (name: string): string[][] =>
  readFileSync(join(root, "tools/books", name), "utf8")
    .trimEnd()
    .split("\n")
    .slice(1)
    .map((l) => l.split("\t"));
interface Found {
  topics: Record<
    string,
    {
      /** [book, heading, page, block] */
      chapters: [string, string, number, number][];
      /** [book, page, block, words] */
      quote: [string, number, number, string] | null;
    }
  >;
  /** Surah number → [book, page, block] */
  surahs: Record<string, [string, number, number][]>;
}
const file = join(root, "data/books/topics.json");
const found: Found = existsSync(file)
  ? (JSON.parse(readFileSync(file, "utf8")) as Found)
  : { topics: {}, surahs: {} };
const bookOf = new Map(BOOKS.map((b) => [b.slug, b]));

export interface Chapter {
  book: Book;
  title: string;
  /** Address after the locale, e.g. /books/umm#239 */
  href: string;
}
export interface Link {
  href: string;
  ar: string;
  /** Empty when the page is in Arabic only. */
  en: string;
}
export interface Topic {
  slug: string;
  ar: string;
  en: string;
  section: Section;
  chapters: Chapter[];
  quote: (Chapter & { words: string }) | null;
  /** Chapters of the site's hadith collections. */
  hadith: Link[];
  /** The site's own pages on it: Quran topics and stories, and other pages. */
  quran: Link[];
  pages: Link[];
}
export interface Section {
  id: string;
  ar: string;
  en: string;
  icon: string;
  color: string;
  topics: Topic[];
}

/** Picture and colour of each section (the site's own icons, public/icons/s). */
const LOOK: Record<string, [string, string]> = {
  aqeedah: ["s/names-of-allah", "#08665c"],
  akhirah: ["s/khatmah", "#45559e"],
  ulum: ["s/quran", "#075c54"],
  hadith: ["s/sources", "#55606e"],
  taharah: ["s/rabbana", "#0f8c7c"],
  salah: ["s/prayer-times", "#2f6aa8"],
  pillars: ["s/qibla", "#8a5a2b"],
  family: ["s/saved-verses", "#c2557a"],
  muamalat: ["s/juz", "#b07a1f"],
  hudud: ["s/hizb", "#a8473f"],
  seerah: ["s/quran-stories", "#7a4fb0"],
  prophets: ["s/explore", "#3d6b9e"],
  adab: ["s/adhkar", "#9a3f6d"],
  dhikr: ["s/rabbana", "#b0476b"],
  usul: ["s/surah-index", "#5b6abf"],
  arabic: ["s/memorisation", "#8a6a3a"],
};
/** A chapter's name without the edition's numbering and brackets: "( 9 كتاب الزكاة )" → "كتاب الزكاة". */
const plain = (title: string) => {
  const name = tidy(title)
    .replace(/^[^\p{L}«]+/u, "")
    .replace(/ \) \d+$/, "")
    .replace(/[\s[(:،.*"]+$/u, "");
  return (/[([]/.test(name) ? name : name.replace(/[)\]]/g, "").replace(/[\s:،.]+$/u, "")) || title;
};
const address = (slug: string, part: number, block: number) =>
  `/books/${slug}#${part + 1}${block > 0 ? `.${block + 1}` : ""}`;

/** Names of the site's pages that topics link to. */
const PAGE_NAMES: Record<string, [string, string]> = {
  "/asmaa": ["أسماء الله الحسنى", "The names of Allah"],
  "/stories": ["قصص القرآن", "Stories of the Quran"],
  "/quran/fahras": ["فهرس السور: المكي والمدني", "Surah index: Makki and Madani"],
  "/quran/sajdah": ["آيات السجدة", "Sajdah ayahs"],
  "/reciters": ["القرّاء والروايات", "Reciters and riwayat"],
  "/tajweed": ["دروس التجويد", "Tajweed lessons"],
  "/tajweed/waqf": ["درس الوقف والابتداء", "Lesson: pausing and starting"],
  "/tajweed/matn/tuhfa": ["تحفة الأطفال", "Tuhfat al-Atfal"],
  "/tajweed/matn/jazariyya": ["المقدمة الجزرية", "Al-Jazariyyah"],
  "/hifz": ["الحفظ والتسميع", "Memorize and recite"],
  "/khatma": ["ختمة القرآن", "Khatma planner"],
  "/hadith": ["كتب الحديث", "Hadith collections"],
  "/prayer": ["مواقيت الصلاة", "Prayer times"],
  "/qibla": ["اتجاه القبلة", "Qibla direction"],
  "/adhkar": ["الأذكار", "Adhkar"],
  "/duas": ["أدعية القرآن", "Supplications of the Quran"],
};
const quranTopics = new Map<string, { ar: string; en: string }>([
  ...MORE_TOPICS.map((t) => [t.slug, { ar: t.ar, en: topicName(t.slug, "en") }] as const),
  ...QURAN_TOPICS.map((t) => [t.slug, { ar: t.ar, en: t.en }] as const),
]);
function linkTo(href: string): Link {
  const [, kind = "", slug = ""] = href.split("/");
  if (kind === "topics") {
    const t = quranTopics.get(slug);
    if (t) return { href, ar: `آيات عن ${t.ar}`, en: t.en && `Ayahs: ${t.en}` };
  }
  if (kind === "stories" && slug) {
    const s = STORIES.find((x) => x.id === slug);
    if (s) return { href, ar: `قصة ${s.ar}`, en: `Story: ${s.en}` };
  }
  if (kind === "books") {
    const b = bookOf.get(slug);
    if (b) return { href, ar: b.ar, en: b.en };
  }
  if (kind === "adhkar" && slug) {
    const p = ADHKAR_PAGES.find((x) => x.slug === slug);
    if (p) return { href, ar: p.name, en: "" };
  }
  const name = PAGE_NAMES[href];
  if (name) return { href, ar: name[0], en: name[1] };
  throw new Error(`topics.tsv links to ${href}, which is not a page the site has`);
}

/** The heading without «كتاب», «باب»… (the same as name_of in tools/books/topics.py for these short names). */
const bare = (s: string) =>
  fold(s)
    .replace(/[^\u0621-\u064a ]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^((كتاب|باب|في|من)\s+)+/, "");
const hadithChapters = COLLECTIONS.filter((c) => c.books.length > 1).flatMap((c) =>
  c.books.map((b) => ({
    name: bare(b.ar),
    link: { href: `/hadith/${c.id}/${b.n}`, ar: `${c.ar}: ${b.ar}`, en: `${c.en}: ${b.en}` },
  })),
);

export const SECTIONS: Section[] = table("topic-sections.tsv").map(([id = "", ar = "", en = ""]) => ({
  id,
  ar,
  en,
  icon: LOOK[id]?.[0] ?? "s/encyclopedia",
  color: LOOK[id]?.[1] ?? "#08665c",
  topics: [],
}));
for (const [section, slug = "", ar = "", en = "", names = "", not = "", links = ""] of table("topics.tsv")) {
  const s = SECTIONS.find((x) => x.id === section);
  if (!s) throw new Error(`topics.tsv: ${slug} is in an unknown section`);
  const f = found.topics[slug] ?? { chapters: [], quote: null };
  const yes = new RegExp(`^(?:${names})$`);
  const no = not ? new RegExp(`^(?:${not})$`) : null;
  const own = links.split(" ").filter(Boolean).map(linkTo);
  const chapters = f.chapters.flatMap(([b, title, part, block]) => {
    const book = bookOf.get(b);
    return book ? [{ book, title: plain(title), href: address(b, part, block) }] : [];
  });
  const q = f.quote;
  const quoted = q && bookOf.get(q[0]);
  s.topics.push({
    slug,
    ar,
    en,
    section: s,
    chapters,
    quote:
      q && quoted
        ? {
            book: quoted,
            title: chapters.find((c) => c.book === quoted)?.title ?? "",
            href: address(q[0], q[1], q[2]),
            words: tidy(q[3]),
          }
        : null,
    // Hadith collections are arranged like the books of law; other sections have no chapters there.
    hadith: ["usul", "arabic", "hadith"].includes(s.id)
      ? []
      : hadithChapters.filter((h) => yes.test(h.name) && !no?.test(h.name)).map((h) => h.link),
    quran: own.filter((l) => /^\/(topics|stories)\//.test(l.href)),
    pages: own.filter((l) => !/^\/(topics|stories)\//.test(l.href)),
  });
}
export const ENTRIES: Topic[] = SECTIONS.flatMap((s) => s.topics);

/** A topic's chapters by the subject of their books, in the library's order. */
export const bySubject = (t: Topic): { subject: Subject; chapters: Chapter[] }[] =>
  SUBJECTS.map((subject) => ({
    subject,
    chapters: t.chapters.filter((c) => c.book.subject === subject),
  })).filter((g) => g.chapters.length > 0);

/** The books that go through the Quran surah by surah, at each surah. */
export const surahInBooks = (n: number): { book: Book; href: string }[] =>
  (found.surahs[String(n)] ?? []).flatMap(([b, part, block]) => {
    const book = bookOf.get(b);
    return book ? [{ book, href: address(b, part, block) }] : [];
  });

/** The topics that lead to one of the site's pages, so that the page can lead back to them. */
export const entriesFor = (path: string): Topic[] =>
  ENTRIES.filter((e) => [...e.quran, ...e.pages].some((l) => l.href === path));
