/**
 * Finding an entry of a list by a part of its name, written the way people type it: with or without
 * hamza, tashkeel and «ال», with either set of digits, with or without the accents of Latin letters.
 */
import { normalizeArabic } from "@mihrab/search";

/** Words apart, one space between them and one before the first. */
export function listText(text: string): string {
  const plain = normalizeArabic(text.replace(/['’‘`ʿʾ]/g, ""))
    .replace(/ء/g, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
  return ` ${plain}`;
}

export const listQuery = (typed: string): string[] => listText(typed).split(" ").filter(Boolean);

/**
 * Every word that was typed begins a word of the entry, after «ال», «و» or a hyphen's «al» too. A number
 * matches as a whole: 5 finds hadith book 5, not 15 and 50. Languages written without spaces match anywhere.
 */
export function inList(text: string, query: readonly string[]): boolean {
  return query.every((word) => {
    if (/^\d+$/.test(word)) return `${text} `.includes(` ${word} `);
    if (/[\u0e00-\u0e7f\u3040-\u30ff\u4e00-\u9fff]/.test(word)) return text.includes(word);
    return ["", "ال", "وال", "لل", "و", "ب"].some((before) => text.includes(` ${before}${word}`));
  });
}
