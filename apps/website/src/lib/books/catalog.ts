/**
 * The books library: what is in it, read when the site is built. Books, authors and subjects are
 * tables in tools/books (one line each); the texts are imported from OpenITI into data/books by
 * tools/books/import_books.py. scripts/books-dist.mjs writes the files the reader downloads.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { brotliDecompressSync } from "node:zlib";
import { tidyHeading } from "./format";

export const BOOKS_ROOT = (() => {
  for (const up of [".", "../..", "..", "../../.."]) {
    const dir = join(process.cwd(), up);
    if (existsSync(join(dir, "tools/books/books.tsv"))) return dir;
  }
  throw new Error("tools/books/books.tsv not found");
})();

interface ManifestBook {
  segment: string;
  base: number;
  parts: number;
  vols: number;
  letters: number;
  /** Editor, publisher, place, number and year of the printed edition the text follows. */
  edition: [string, string, string, string, string];
  shelf: number;
}
interface Segment {
  id: string;
  base: number;
  parts: number;
  packs: number[];
  packStarts: number[];
  shelves: number[];
  stop: string[];
}
interface Manifest {
  segments: Segment[];
  books: Record<string, ManifestBook>;
}

const table = (name: string): Record<string, string>[] => {
  const [head = "", ...rows] = readFileSync(join(BOOKS_ROOT, "tools/books", name), "utf8")
    .trimEnd()
    .split("\n");
  const keys = head.split("\t");
  return rows.map((r) => Object.fromEntries(r.split("\t").map((v, i) => [keys[i] ?? "", v])));
};
const manifestFile = join(BOOKS_ROOT, "data/books/manifest.json");
const manifest: Manifest = existsSync(manifestFile)
  ? (JSON.parse(readFileSync(manifestFile, "utf8")) as Manifest)
  : { segments: [], books: {} };

export interface Subject {
  id: string;
  ar: string;
  en: string;
  aboutAr: string;
  aboutEn: string;
  icon: string;
  color: string;
}
export interface Author {
  id: string;
  ar: string;
  fullAr: string;
  en: string;
  /** Year of death, Hijri and Gregorian. */
  ah: number;
  ce: number;
  aboutAr: string;
  aboutEn: string;
}
export interface Book {
  slug: string;
  subject: Subject;
  author: Author;
  ar: string;
  en: string;
  aboutAr: string;
  aboutEn: string;
  /** The OpenITI text this is, e.g. 0676Nawawi.RiyadSalihin.Shamela0012836-ara1 */
  version: string;
  base: number;
  parts: number;
  vols: number;
  letters: number;
  shelf: number;
  edition: { editor: string; publisher: string; place: string; number: string; year: string };
}

/** Picture and colour of each subject: the site's own section icons (public/icons/s). */
const LOOK: Record<string, [string, string]> = {
  aqidah: ["s/names-of-allah", "#1f7a5a"],
  tafsir: ["s/quran", "#2b7d6e"],
  "quran-sciences": ["s/tajweed-lessons", "#b0476b"],
  hadith: ["s/hadith", "#a8473f"],
  "hadith-commentary": ["s/hadith", "#b26a12"],
  "hadith-sciences": ["s/sources", "#55606e"],
  "fiqh-hanafi": ["s/prayer-times", "#2f6aa8"],
  "fiqh-maliki": ["s/prayer-times", "#1f7a5a"],
  "fiqh-shafii": ["s/prayer-times", "#7a4fb0"],
  "fiqh-hanbali": ["s/prayer-times", "#a8473f"],
  "fiqh-general": ["s/guides-articles", "#45559e"],
  usul: ["s/surah-index", "#14808a"],
  seerah: ["s/quran-stories", "#7a4fb0"],
  history: ["s/explore", "#3d6b9e"],
  biography: ["s/reciters", "#9a3f6d"],
  heart: ["s/adhkar", "#c2557a"],
  language: ["s/memorisation", "#5b6abf"],
  adab: ["s/my-library", "#8a6a3a"],
};

export const SUBJECTS: Subject[] = table("subjects.tsv").map((r) => ({
  id: r.id ?? "",
  ar: r.name_ar ?? "",
  en: r.name_en ?? "",
  aboutAr: r.about_ar ?? "",
  aboutEn: r.about_en ?? "",
  icon: LOOK[r.id ?? ""]?.[0] ?? "s/my-library",
  color: LOOK[r.id ?? ""]?.[1] ?? "#1f7a5a",
}));
const subjects = new Map(SUBJECTS.map((s) => [s.id, s]));
const authors = new Map<string, Author>(
  table("authors.tsv").map((r) => {
    const ah = Number(r.died_ah);
    return [
      r.id ?? "",
      {
        id: r.id ?? "",
        ar: r.name_ar ?? "",
        fullAr: r.full_name_ar ?? "",
        en: r.name_en ?? "",
        ah,
        ce: Math.floor(ah * 0.970229 + 621.5709),
        aboutAr: r.about_ar ?? "",
        aboutEn: r.about_en ?? "",
      },
    ];
  }),
);

/** Every imported book, in the order of books.tsv (by subject, the best known first). */
export const BOOKS: Book[] = table("books.tsv").flatMap((r) => {
  const slug = r.slug ?? "";
  const m = manifest.books[slug];
  if (!m) return [];
  const subject = subjects.get(r.subject ?? "");
  const author = authors.get(r.author ?? "");
  if (!subject || !author) throw new Error(`books.tsv: ${slug} names an unknown subject or author`);
  const [editor, publisher, place, number, year] = m.edition;
  return [
    {
      slug,
      subject,
      author,
      ar: r.title_ar ?? "",
      en: r.title_en ?? "",
      aboutAr: r.about_ar ?? "",
      aboutEn: r.about_en ?? "",
      version: r.version ?? "",
      base: m.base,
      parts: m.parts,
      vols: m.vols,
      letters: m.letters,
      shelf: m.shelf,
      edition: { editor, publisher, place, number, year },
    },
  ];
});

export const booksIn = (subject: string) => BOOKS.filter((b) => b.subject.id === subject);
/** Authors with at least one book here, oldest first. */
export const AUTHORS: Author[] = [...new Set(BOOKS.map((b) => b.author))].sort((a, b) => a.ah - b.ah);
export const booksBy = (author: string) => BOOKS.filter((b) => b.author.id === author);

/** Shown first on the front page: one or two well-known books of each kind. */
export const PICKS = [
  "riyad-salihin",
  "tafsir-ibn-kathir",
  "sirat-ibn-hisham",
  "ihya",
  "bulugh-maram",
  "fath-bari",
  "adhkar",
  "zad-maad",
  "aqidah-tahawiyya",
  "jami-ulum-hikam",
  "daa-dawa",
  "shamail-tirmidhi",
  "tafsir-jalalayn",
  "tafsir-tabari",
  "risala-shafii",
  "bidayat-mujtahid",
  "muqaddimat-ibn-khaldun",
  "ajurrumiyya",
  "sayd-khatir",
  "bidaya-nihaya",
  "rihlat-ibn-battuta",
].flatMap((slug) => BOOKS.filter((b) => b.slug === slug));

/** Part of the text files' addresses. A file never changes once published; if one must, raise this. */
export const TEXT_VERSION = "1";
/** Words on almost every page: a search leaves them out. */
export const STOP = [...new Set(manifest.segments.flatMap((s) => s.stop))];
/** Changes whenever a batch of books is added: part of the word index's address. */
export const BOOKS_VERSION = String(manifest.segments.reduce((n, s) => n + s.parts, 0));
/** First page number of every downloaded file (scripts/books/store.ts). */
export const PACK_STARTS = manifest.segments.flatMap((s) => s.packStarts);
export const TOTAL_PARTS = manifest.segments.reduce((n, s) => n + s.parts, 0);

export interface BookHead {
  slug: string;
  /** Headings of the first two levels: [level, title, page, block]. */
  toc: [number, string, number, number][];
  headings: number;
  /** Volume and page of the printed edition the book begins at. */
  pages: [number, number];
  /** The blocks of the first page. */
  first: string[];
}
const heads = new Map<string, Map<string, BookHead>>();
/** What the book's own page shows without downloading anything: its chapters and first page. */
export function bookHead(slug: string): BookHead {
  const segment = manifest.books[slug]?.segment ?? "";
  let seg = heads.get(segment);
  if (!seg) {
    const raw = brotliDecompressSync(
      readFileSync(join(BOOKS_ROOT, `data/books/seg-${segment}/books.br`)),
    ).toString("utf8");
    seg = new Map(
      raw.split("\n").map((line) => {
        const head = JSON.parse(line) as BookHead;
        for (const h of head.toc) h[1] = tidyHeading(h[1]);
        return [head.slug, head];
      }),
    );
    heads.set(segment, seg);
  }
  const head = seg.get(slug);
  if (!head) throw new Error(`data/books: no text for ${slug}`);
  return head;
}
