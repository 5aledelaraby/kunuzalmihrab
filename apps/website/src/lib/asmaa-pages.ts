/**
 * A page for each of the names of Allah after «الله» (pages/[locale]/asmaa/[name].astro), Arabic only.
 *
 * What a name means is said in the words of the scholars, cut out of books of the library: al-Khattabi
 * and al-Halimi as al-Bayhaqi quotes them in «الأسماء والصفات», and Ibn al-Athir in «النهاية في غريب
 * الحديث والأثر». asmaa-words.json gives the page and the block of the book and the words a passage
 * starts and ends with; the build stops if they are not there. Left out are only the marks of the
 * printed edition (page numbers, footnote numbers and the sigla of its sources).
 *
 * `ayahs` hold the name itself, `near` are ayahs in its sense where the Quran has the verb or another
 * form («والله يقبض ويبسط» for القابض).
 */
import { cut } from "./adhkar-pages";
import { NAMES, type Name } from "./asmaa";
import { bookPage } from "./books/read";
import { hadithByNumber, type QuotedHadith } from "./surah-hadith";
import words from "./asmaa-words.json";

type Who = "khattabi" | "halimi" | "bayhaqi" | "athir";
/** [who says it, page, first block, blocks, first words, last words] */
type Cut = [Who, number, number, number, string, string];
interface Row {
  slug: string;
  quotes: Cut[];
  ayahs: string[];
  near: string[];
  /** Page and block of the name's chapter in al-Ghazali's «المقصد الأسنى». */
  maqsad: [number, number];
}
const ROWS = words as unknown as Record<string, Row>;

const BOOK: Record<Who, { slug: string; says: string; title: string }> = {
  khattabi: { slug: "asma-sifat", says: "قال الخطابي، نقله البيهقي في", title: "الأسماء والصفات" },
  halimi: { slug: "asma-sifat", says: "قال الحليمي، نقله البيهقي في", title: "الأسماء والصفات" },
  bayhaqi: { slug: "asma-sifat", says: "من كتاب البيهقي", title: "الأسماء والصفات" },
  athir: { slug: "nihaya-gharib", says: "قال ابن الأثير في", title: "النهاية في غريب الحديث والأثر" },
};
const place = (slug: string, page: number, block: number) =>
  `/ar/books/${slug}#${page + 1}${block > 0 ? `.${block + 1}` : ""}`;

/** A block's words without the marks of the printed edition. */
const plain = (block: string) =>
  block
    .slice(1)
    .replace(/⟦\d+:\d+⟧/g, " ")
    .replace(/\[ه\]|\((?:ه|س|ه س)\)|«\d+»|\*|\(\d+- النهاية- \d+\)/g, " ")
    .replace(/\s+/g, " ")
    .replace(/ ([،,؛:.])/g, "$1")
    .replace(/,/g, "،")
    .trim();

export interface Quote {
  text: string;
  says: string;
  title: string;
  href: string;
}
function quote([who, page, block, count, from, to]: Cut): Quote {
  const book = BOOK[who];
  const text = bookPage(book.slug, page)
    .slice(block, block + count)
    .map(plain)
    .join(" ")
    .replace(/\s+/g, " ");
  const start = text.indexOf(from);
  const end = text.indexOf(to, start);
  if (start < 0 || end < 0) throw new Error(`asmaa: «${from} … ${to}» is not in ${book.slug} ${page}`);
  return {
    text: text.slice(start, end + to.length),
    says: book.says,
    title: book.title,
    href: place(book.slug, page, block),
  };
}

export interface NamePage extends Name {
  slug: string;
  title: string;
  description: string;
  quotes: Quote[];
  /** The prophet's own words on the four names of 57:3, from Sahih Muslim. */
  hadith?: { text: string; from: QuotedHadith };
  ayahs: string[];
  near: string[];
  maqsad: string;
}

/** «أنت الأول فليس قبلك شيء…»: the dua that explains الأول والآخر والظاهر والباطن. */
const FOUR = new Set(["الأول", "الآخر", "الظاهر", "الباطن"]);
function fourNames(): NonNullable<NamePage["hadith"]> {
  const from = hadithByNumber(["muslim", 2713]);
  const text = cut(from.text, "أنت الأول", "دونك شىء");
  if (!text) throw new Error("asmaa: Muslim 2713 does not hold the four names");
  return { text, from };
}

const page = (name: Name): NamePage | undefined => {
  const row = ROWS[String(name.n)];
  if (!row) return undefined;
  const quotes = row.quotes.map(quote);
  const hadith = FOUR.has(name.ar) ? fourNames() : undefined;
  const says = quotes[0]?.text ?? hadith?.text ?? "";
  const verses =
    row.ayahs.length > 0
      ? "والآيات التي ورد فيها مع التفسير"
      : row.near.length > 0
        ? "وآيات في معناه مع التفسير"
        : "مع مصدره";
  const short = says.length > 90 ? `${says.slice(0, 90).replace(/[\s،]+\S*$/, "")}…` : says;
  return {
    ...name,
    slug: row.slug,
    title: `معنى اسم الله ${name.ar} ${
      row.ayahs.length > 0 ? "والآيات التي ورد فيها" : row.near.length > 0 ? "وآيات في معناه" : "عند العلماء"
    }`,
    description: `معنى اسم الله ${name.ar}: «${short}». ${quotes.length > 0 ? "من كلام العلماء في كتبهم" : "من صحيح مسلم"}، ${verses}.`,
    quotes,
    ...(hadith ? { hadith } : {}),
    ayahs: row.ayahs,
    near: row.near,
    maqsad: place("maqsad-asna", ...row.maqsad),
  };
};

/** The addresses alone, for menus and the sitemap: reads no book. */
export const NAME_SLUGS = new Map(
  NAMES.flatMap((x) => {
    const row = ROWS[String(x.n)];
    return row ? [[x.n, row.slug] as const] : [];
  }),
);
export const namePages = (): NamePage[] => NAMES.flatMap((x) => page(x) ?? []);
