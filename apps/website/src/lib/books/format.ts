/**
 * One block of a book as HTML. Used when the site is built (the first page of every book) and in
 * the browser (the rest), so both look the same.
 *
 * A block is a string whose first character says what it is: 1-5 a heading of that level, p a
 * paragraph, v a line of verse. ⟦2:15⟧ inside it marks where page 15 of volume 2 of the printed
 * edition begins.
 */
import { matches } from "./words";

export const PAGE_MARK = /⟦(\d+):(\d+)⟧/g;

export interface FormatOptions {
  /** Printed volumes: a page mark names its volume only when there is more than one. */
  vols: number;
  /** Words to highlight, as words.ts writes them. */
  mark?: ReadonlySet<string>;
  /** Surah names in Arabic without vowels, 0-based: a named ayah becomes a link to it. */
  suras?: readonly string[];
  /** How many ayahs each surah has: a misprinted number in a book does not become a link. */
  ayas?: readonly number[];
  /** Where the site's ayah pages are, e.g. "/ar/quran". */
  quran?: string;
  /** Arabic-Indic digits, or Western ones. */
  digits: (n: number | string) => string;
  volume: string;
  page: string;
}

const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const bare = (s: string) =>
  s
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .trim();
const REF =
  /\[\s?(?:سورة\s)?([\u0621-\u064a][\u0621-\u064a\s]{1,14}?)\s?[:/]?\s?(\d{1,3})(?:\s?[-–،,]\s?\d{1,3})*\s?\]/g;

let suraIndex: Map<string, number> | null = null;
function suraNumber(name: string, suras: readonly string[]): number {
  suraIndex ??= new Map(
    suras.flatMap((n, i) => {
      const b = bare(n);
      return [[b, i + 1] as const, [b.replace(/^ال/, ""), i + 1] as const];
    }),
  );
  return suraIndex.get(bare(name)) ?? 0;
}

/** Words that a number written against them belongs to («سنة15», «ص33»), or completes (1 typed for ا). */
const NUMBERED = /^(?:(?:ال)?(?:سنة|عام|صفحة|جزء|مجلد|رقم|آية|باب|مسألة)|[صجوف]|حديث|.*(?:هذ|إذ|أعو))$/;
const VOWELS = /[\u064b-\u0652]/g;
/**
 * Leaves out what the digital copy kept of a printed edition's notes when the notes themselves are
 * not in it: the numbers that pointed to them, as «3» or written against the word (الشرط2) or its
 * closing quotation mark. Only what is shown changes; the files keep the source's text.
 */
export const tidy = (text: string) =>
  /\d/.test(text)
    ? text
        .replace(/\s?«[1-9]\d?»/g, "")
        .replace(
          /([\u0621-\u0652]+)[1-9]\d?(?!\s?[:,-]\s?\d)(?=[\s،.؛:,!؟?»"-]|$)/g,
          (all, word: string, at: number) =>
            // After an ayah it is the ayah's: {…} الإسراء36.
            NUMBERED.test(word.replace(VOWELS, "")) || /[}﴾]\s*$/.test(text.slice(Math.max(0, at - 3), at))
              ? all
              : word,
        )
        .replace(/([\u0621-\u0652.!؟]\s?["”»])[1-9]\d?(?=[\s،.؛:,!؟?-]|$)/g, "$1")
    : text;
/** A heading: also without the end of a numbering whose beginning the source lost, "باب الجنائز ) 1". */
export const tidyHeading = (title: string) => {
  const name = tidy(title);
  return name.includes("(") ? name : name.replace(/\s*\)\s?\d*$/, "") || title;
};

/** Text without page marks, for copying, sharing and searching. */
export const plain = (block: string) =>
  tidy(block.slice(1).replace(PAGE_MARK, " ")).replace(/\s+/g, " ").trim();

function inline(text: string, o: FormatOptions): string {
  let out = "";
  let at = 0;
  const piece = (s: string) => {
    const hits = o.mark ? matches(s, o.mark) : [];
    let html = "";
    let from = 0;
    for (const h of hits) {
      html += `${escape(s.slice(from, h.start))}<mark>${escape(s.slice(h.start, h.end))}</mark>`;
      from = h.end;
    }
    return html + escape(s.slice(from));
  };
  for (const m of text.matchAll(PAGE_MARK)) {
    out += piece(text.slice(at, m.index));
    const [, v = "1", p = "1"] = m;
    const label = o.vols > 1 ? `${o.digits(v)}/${o.digits(p)}` : o.digits(p);
    const name = `${o.vols > 1 ? `${o.volume} ${o.digits(v)}، ` : ""}${o.page} ${o.digits(p)}`;
    out += `<span class="bk-pg" data-v="${v}" data-p="${p}" role="note" aria-label="${escape(name)}" title="${escape(name)}">${label}</span>`;
    at = m.index + m[0].length;
  }
  out += piece(text.slice(at));
  out = out.replace(/﴿([^﴿﴾]{1,1200})﴾/g, '<span class="bk-aya">﴿$1﴾</span>');
  if (o.suras && o.quran) {
    const suras = o.suras;
    out = out.replace(REF, (all, name: string, aya: string) => {
      const n = suraNumber(name, suras);
      return n && Number(aya) > 0 && Number(aya) <= (o.ayas?.[n - 1] ?? 286)
        ? `<a class="bk-ref" href="${o.quran}/${n}/${Number(aya)}">${all}</a>`
        : all;
    });
  }
  return out;
}

export function blockHtml(block: string, index: number, o: FormatOptions): string {
  const kind = block[0] ?? "p";
  const heading = kind >= "1" && kind <= "5";
  const body = inline((heading ? tidyHeading : tidy)(block.slice(1).trim()), o);
  if (heading) {
    const level = Math.min(Number(kind) + 1, 6);
    return `<h${level} class="bk-h bk-h${kind}" data-b="${index}">${body}</h${level}>`;
  }
  if (kind === "v") {
    const [a = "", b = ""] = body.split(/\s\.\.\.\s/);
    return `<p class="bk-v" data-b="${index}" tabindex="-1"><span>${a}</span><span class="bk-gap"> ... </span><span>${b}</span></p>`;
  }
  return `<p data-b="${index}" tabindex="-1">${body}</p>`;
}

export const partHtml = (blocks: readonly string[], o: FormatOptions) =>
  blocks.map((b, i) => blockHtml(b, i, o)).join("\n");
