/**
 * Finding a reciter, or any other name in a list (scripts/search-list.ts), by a part of it, written the way people type it: with or without hamza,
 * tashkeel and «ال», ة or ه, ى or ي, joined or apart (عبدالباسط), on an Arabic, Persian or Urdu
 * keyboard, or in Latin letters (Husary, Hussary, Al-Hosary).
 */
import { normalizeArabic } from "@mihrab/search";

export interface ListIndex {
  /** The words of the name, folded. */
  name: string[];
  /** Everything it can be found by: the name, then details such as the riwayah and the style. */
  all: string;
  /** The same without spaces, for a name typed as one word. */
  joined: string;
}

function fold(text: string): string {
  return (
    normalizeArabic(
      text
        .replace(/['’‘`ʿʾ]/g, "")
        .replace(/[یې]/g, "ي")
        .replace(/ک/g, "ك")
        .replace(/[ہھە]/g, "ه"),
    )
      .replace(/ء/g, "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      // The same name is spelled several ways in Latin letters: Yasser/Yasir, Dossary/Dosari.
      .replace(/ee/g, "i")
      .replace(/oo|ou/g, "u")
      .replace(/[ey]/g, "i")
      .replace(/o/g, "u")
      .replace(/([a-z])\1+/g, "$1")
  );
}

const words = (text: string) => fold(text).split(" ").filter(Boolean);
/** The word without its article, when enough of it is left to search for. */
const bare = (word: string) => word.replace(/^(?:ال(?=.{3})|[ai]l(?=[a-z]{3}))/, "");
const isArticle = (word: string) => /^(?:ال|[ai]l)$/.test(word);

export function listIndex(
  names: (string | null | undefined)[],
  details: (string | null | undefined)[] = [],
): ListIndex {
  const name = words(names.filter(Boolean).join(" "));
  const all = [...name, ...words(details.filter(Boolean).join(" "))];
  return { name, all: all.join(" "), joined: all.join("") };
}

export function listQuery(text: string): string[] {
  const typed = words(text);
  const useful = typed.filter((w) => !isArticle(w));
  return useful.length > 0 ? useful : typed;
}

/** 0: not this one; 1: every word is found in it; 2: and the first one begins a part of the name. */
export function matchList(index: ListIndex, query: string[]): 0 | 1 | 2 {
  const found = (w: string) => {
    // A number is typed from its beginning: 2 finds 2 and 20, not 12.
    if (/^\d+$/.test(w)) return ` ${index.all}`.includes(` ${w}`);
    return index.all.includes(w) || index.all.includes(bare(w)) || (w.length > 4 && index.joined.includes(w));
  };
  if (!query.every(found)) return 0;
  const first = bare(query[0] ?? "");
  return index.name.some((n) => n.startsWith(first) || bare(n).startsWith(first)) ? 2 : 1;
}
