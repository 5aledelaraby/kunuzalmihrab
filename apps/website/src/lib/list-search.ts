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

/** Said around a name, and no part of it («الشيخ», «سورة»). */
const AROUND = new Set(
  words(
    "الشيخ شيخ القارئ قارئ المقرئ سورة السورة ابحث عن عاوز عايز اريد هات sheikh shaikh shaykh qari reciter surah sura search for find the",
  ),
);

/** Letters that sound alike are heard one for the other. */
const sound = (word: string) =>
  bare(word)
    .replace(/[صث]/g, "س")
    .replace(/ط/g, "ت")
    .replace(/[ضظ]/g, "د")
    .replace(/ذ/g, "ز")
    .replace(/ح/g, "ه")
    .replace(/غ/g, "ج")
    .replace(/kh|q/g, "k")
    .replace(/gh/g, "g")
    .replace(/dh|th/g, "d")
    .replace(/z/g, "s")
    .replace(/c/g, "k");

/** How many letters are to be changed, added or dropped to make one word of the other. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length]!;
}

/**
 * The words for the search box, from what a recognizer heard (its guesses, the likeliest first): a
 * guess that finds something as it is; else the words of a guess that go together, without those said
 * around a name, a word heard a little differently (الحصاري) taken for the list's own (الحصري).
 * `names`: the rows' text as they show it. `found` is false when nothing in the list is like it.
 */
export function spokenQuery(
  rows: ListIndex[],
  names: string[],
  guesses: string[],
): { text: string; found: boolean } {
  const said = guesses
    .map((g) =>
      g
        .replace(/[.,،؛؟?!…]+/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter(Boolean);
  const matches = (query: string[], among = rows) => among.filter((r) => matchList(r, query) > 0);
  for (const text of said) if (matches(listQuery(text)).length > 0) return { text, found: true };

  const own = new Map<string, string>();
  for (const word of names.join(" ").split(/[\s()،,–/-]+/)) {
    const key = fold(word);
    if (key.length > 2 && !key.includes(" ") && !own.has(key)) own.set(key, word);
  }
  /** The list's own words that are most like it: more than one may be as near. */
  const nearest = (key: string): string[] => {
    const heard = sound(key);
    const most = heard.length < 4 ? 0 : heard.length < 6 ? 1 : 2;
    const at = [...own].map(([k, word]) => ({ word, d: distance(heard, sound(k)) }));
    const least = Math.min(...at.map(({ d }) => d));
    return least > most ? [] : at.filter(({ d }) => d === least).map(({ word }) => word);
  };

  let best = { text: "", score: 0 };
  for (const guess of said) {
    const parts = guess
      .split(" ")
      .filter((text) => !listQuery(text).every((k) => AROUND.has(k) || isArticle(k)))
      .map((text) => {
        const near = matches(listQuery(text)).length === 0;
        const options = near ? nearest(listQuery(text).join("")) : [text];
        const all = options.reduce((n, o) => n + matches(listQuery(o)).length, 0);
        return { options, near, all, text: "" };
      })
      .filter(({ options }) => options.length > 0);
    // The rarest word says most, and one heard as it is says more than one that is only like it; the
    // others stay as long as they are found together with it.
    let left = rows;
    for (const p of [...parts].sort((a, b) => Number(a.near) - Number(b.near) || a.all - b.all)) {
      p.text = p.options.find((o) => matches(listQuery(o), left).length > 0) ?? "";
      if (p.text) left = matches(listQuery(p.text), left);
    }
    const kept = parts.filter((p) => p.text);
    const score = kept.reduce((n, p) => n + (p.near ? 1 : 2), 0);
    if (score > best.score) best = { text: kept.map((p) => p.text).join(" "), score };
  }
  return best.score > 0 ? { text: best.text, found: true } : { text: said[0] ?? "", found: false };
}
