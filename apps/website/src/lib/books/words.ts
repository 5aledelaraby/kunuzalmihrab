/**
 * How a word is looked up in the books. tools/books/words.py does exactly the same when the books
 * are imported; scripts/test/books.test.ts holds the two together with tools/books/words.fixture.json.
 *
 * Letters are compared without vowel marks, with one form of alef, yaa, taa marbuta and the hamza
 * carriers, and without a joined «and», «so» and the article. For finding only: the text shown is
 * never changed.
 */
const SHARDS = 512;
const MARKS = /[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g;
const FORMS: Record<string, string> = { أ: "ا", إ: "ا", آ: "ا", ٱ: "ا", ى: "ي", ة: "ه", ؤ: "و", ئ: "ي" };
const FORM = /[أإآٱىةؤئ]/g;
const WORD = /[\u0621-\u064a]{2,}/g;

export const fold = (s: string): string => s.replace(MARKS, "").replace(FORM, (c) => FORMS[c] ?? c);

export function stem(w: string): string {
  const n = w.length;
  const first = w[0] ?? "";
  const next = w.slice(1, 3);
  if (n >= 6 && next === "ال" && "وفبك".includes(first)) return w.slice(3);
  if (n >= 6 && next === "لل" && "وف".includes(first)) return w.slice(3);
  if (n >= 5 && (w.startsWith("ال") || w.startsWith("لل"))) return w.slice(2);
  if (n >= 5 && "وف".includes(first)) return w.slice(1);
  return w;
}

export const tokens = (text: string): string[] => (fold(text).match(WORD) ?? []).map(stem);

/** Which of the index files a word is in (FNV-1a). */
export function shardOf(term: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < term.length; i++) h = Math.imul(h ^ term.charCodeAt(i), 0x01000193) >>> 0;
  return h % SHARDS;
}

export interface Match {
  start: number;
  end: number;
}

/** Where the words of a query stand in a text (for highlighting), in the text's own positions. */
export function matches(text: string, wanted: ReadonlySet<string>): Match[] {
  if (wanted.size === 0) return [];
  // Positions of the folded string back in the original: folding only removes marks.
  let folded = "";
  const at: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = text[i] ?? "";
    if (/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/.test(c)) continue;
    folded += FORMS[c] ?? c;
    at.push(i);
  }
  const out: Match[] = [];
  for (const m of folded.matchAll(WORD)) {
    if (!wanted.has(stem(m[0]))) continue;
    const s = m.index;
    const last = at[s + m[0].length - 1] ?? 0;
    // Include the marks that sit on the last letter.
    let end = last + 1;
    while (end < text.length && /[\u064b-\u065f\u0670]/.test(text[end] ?? "")) end++;
    out.push({ start: at[s] ?? 0, end });
  }
  return out;
}
