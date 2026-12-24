/** Titles and descriptions of the hadith collections and their books, counted from the text itself. */
import { formatNumber } from "@mihrab/i18n";
import {
  bookTitle,
  hadithCount,
  hadithCountAr,
  type HadithBook,
  type HadithCollection,
} from "./hadith-books";

export interface HadithSeo {
  title: string;
  description: string;
}

const ar = (v: number) => formatNumber("ar", v);
/** «الأربعون النووية كاملة مكتوبة»، «سنن النسائي مكتوبة»، «صحيح البخاري مكتوبًا». */
const written = (name: string) => (/^(سنن|الأربعون|أربعون)/.test(name) ? "مكتوبة" : "مكتوبًا");
const numbers = (b: HadithBook) => [Number(b.h[0]![0]), Number(b.h[b.h.length - 1]![0])] as const;

export function collectionSeo(c: HadithCollection, arabic: boolean): HadithSeo {
  const total = hadithCount(c);
  const single = c.books.length === 1;
  if (!arabic) {
    if (single)
      return {
        title: `${c.en} in Arabic: all ${total} hadith`,
        description: `${c.en}: all ${total} hadith on one page in their fully vocalized Arabic text, each with its number and a link of its own, and a filter by word.`,
      };
    return {
      title: `${c.en} in Arabic: ${formatNumber("en", total)} hadith in ${c.books.length} books`,
      description: `${c.en} book by book: ${formatNumber("en", total)} hadith in ${c.books.length} books in their fully vocalized Arabic text. Open a book, or go straight to a hadith by its number.`,
    };
  }
  if (single)
    return {
      title: `${c.ar} كاملة مكتوبة بالتشكيل (${hadithCountAr(total, ar)})`,
      description: `${c.ar} في صفحة واحدة: ${hadithCountAr(total, ar)} بنصّها العربي المشكول، ولكل حديث رقمه ورابطه، مع بحث بأي كلمة من الحديث.`,
    };
  const some = c.books
    .slice(0, 5)
    .map((b) => b.ar)
    .join("، و");
  return {
    title: `${c.ar} ${written(c.ar)} بالتشكيل: ${hadithCountAr(total, ar)} في ${ar(c.books.length)} كتابًا`,
    description: `${c.ar} كتابًا كتابًا بالنص العربي المشكول: ${some}، وغيرها. افتح الكتاب، أو اكتب رقم الحديث لتصل إليه مباشرة.`,
  };
}

export function bookSeo(
  c: HadithCollection,
  b: HadithBook,
  prev: HadithBook | undefined,
  next: HadithBook | undefined,
  arabic: boolean,
): HadithSeo {
  const title = bookTitle(b, arabic);
  const [first, last] = numbers(b);
  const one = b.h.length === 1;
  if (!arabic) {
    const name = /book|^The /i.test(title) ? title : `Book of ${title}`;
    return {
      title: `${name}: ${c.en}, ${b.h.length} hadith in Arabic`,
      description: `${name} from ${c.en}: ${one ? `hadith number ${first}` : `${b.h.length} hadith, numbers ${first} to ${last},`} in fully vocalized Arabic, each with its number and a link of its own.`,
    };
  }
  const near = [prev && `قبله ${bookTitle(prev, true)}`, next && `بعده ${bookTitle(next, true)}`]
    .filter(Boolean)
    .join(" و");
  // Search results cut a title near 60 characters; the names of the book and collection come first.
  const long = title.length + c.ar.length > 38;
  return {
    title: long
      ? `${title} من ${c.ar}`
      : `${title} من ${c.ar} ${b.ar === "المقدمة" ? "مكتوبة" : "مكتوبًا"} بالتشكيل`,
    description: `${title} من ${c.ar}: ${hadithCountAr(b.h.length, ar)} بالنص العربي المشكول، ${one ? `وهو الحديث رقم ${ar(first)}` : `من الحديث رقم ${ar(first)} إلى الحديث رقم ${ar(last)}`}، ولكل حديث رابطه.${near ? ` ${near}.` : ""}`,
  };
}
