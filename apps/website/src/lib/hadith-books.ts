/**
 * The hadith collections (owner request 2026-12-18): Sahih al-Bukhari, Sahih Muslim and an-Nawawi's
 * Forty, Arabic text as received from the open hadith-api project (public domain, Unlicense), in
 * data/hadith/collections.json, built by tools/hadith (white space and direction marks cleaned).
 * Bukhari keeps the source numbering; Muslim is one entry per Muhammad Fu'ad Abd al-Baqi number,
 * with all its narrations together. The Arabic book titles were added by us and reviewed by the
 * owner (the source has English titles only).
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export interface HadithBook {
  n: number;
  ar: string;
  en: string;
  /** [number as shown, Arabic text (narrations separated by line breaks)] */
  h: [string, string][];
}
export type CollectionId = "bukhari" | "muslim" | "nawawi";
export interface HadithCollection {
  id: CollectionId;
  ar: string;
  en: string;
  books: HadithBook[];
}

function repoRoot(): string {
  let dir = dirname(fileURLToPath(import.meta.url));
  while (!existsSync(join(dir, "pnpm-workspace.yaml"))) {
    const parent = dirname(dir);
    if (parent === dir) throw new Error("Could not find the repository root");
    dir = parent;
  }
  return dir;
}

const NAMES: Record<CollectionId, [string, string]> = {
  bukhari: ["صحيح البخاري", "Sahih al-Bukhari"],
  muslim: ["صحيح مسلم", "Sahih Muslim"],
  nawawi: ["الأربعون النووية", "An-Nawawi's Forty Hadith"],
};

const raw = JSON.parse(
  readFileSync(join(repoRoot(), "data", "hadith", "collections.json"), "utf8"),
) as Record<CollectionId, { books: HadithBook[] }>;

export const COLLECTIONS: HadithCollection[] = (["bukhari", "muslim", "nawawi"] as const).map((id) => ({
  id,
  ar: NAMES[id][0],
  en: NAMES[id][1],
  books: raw[id].books,
}));

export const collection = (id: string) => COLLECTIONS.find((c) => c.id === id);

/** «كتاب الإيمان» (the introduction of Muslim is «المقدمة»). */
export const bookTitle = (b: HadithBook, ar: boolean) =>
  ar ? (b.ar === "المقدمة" ? b.ar : `كتاب ${b.ar}`) : b.en;

export const hadithCount = (c: HadithCollection) => c.books.reduce((n, b) => n + b.h.length, 0);

/** «٧ أحاديث»، «٢١٥ حديثًا»، «١٠٠ حديث» (Arabic number agreement). */
export function hadithCountAr(n: number, fmt: (v: number) => string): string {
  const r = n % 100;
  const word = n % 100 === 0 || r <= 2 ? "حديث" : r <= 10 ? "أحاديث" : "حديثًا";
  if (n === 1) return "حديث واحد";
  if (n === 2) return "حديثان";
  return `${fmt(n)} ${word}`;
}
