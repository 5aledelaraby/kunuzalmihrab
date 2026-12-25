/**
 * The hadith collections: Sahih al-Bukhari, Sahih Muslim and an-Nawawi's Forty (owner request
 * 2026-12-18), then seven more (owner request 2026-12-24: the reference app's list of collections),
 * Arabic text as received from the open hadith-api project (public domain, Unlicense), in
 * data/hadith/collections.json, built by tools/hadith (white space and direction marks cleaned).
 * Bukhari keeps the source numbering; Muslim is one entry per Muhammad Fu'ad Abd al-Baqi number,
 * with all its narrations together. The Arabic book titles were added by us (the source has
 * English titles only); the owner reviewed the first three, the seven added on 2026-12-24 await
 * his review.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import RESTORED from "./hadith-restored.json";

export interface HadithBook {
  n: number;
  ar: string;
  en: string;
  /** [number as shown, Arabic text (narrations separated by line breaks)] */
  h: [string, string][];
}
export type CollectionId =
  | "bukhari"
  | "muslim"
  | "abudawud"
  | "nasai"
  | "tirmidhi"
  | "ibnmajah"
  | "malik"
  | "nawawi"
  | "qudsi"
  | "dehlawi";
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
  abudawud: ["سنن أبي داود", "Sunan Abi Dawud"],
  nasai: ["سنن النسائي", "Sunan an-Nasa'i"],
  tirmidhi: ["جامع الترمذي", "Jami' at-Tirmidhi"],
  ibnmajah: ["سنن ابن ماجه", "Sunan Ibn Majah"],
  malik: ["موطأ مالك", "Muwatta Malik"],
  nawawi: ["الأربعون النووية", "An-Nawawi's Forty Hadith"],
  qudsi: ["الأربعون القدسية", "Forty Hadith Qudsi"],
  dehlawi: ["أربعون ولي الله الدهلوي", "Forty Hadith of Shah Waliullah Dehlawi"],
};

/** The order the collections are listed in: the nine books, then the forties. */
const ORDER: CollectionId[] = [
  "bukhari",
  "muslim",
  "abudawud",
  "nasai",
  "tirmidhi",
  "ibnmajah",
  "malik",
  "nawawi",
  "qudsi",
  "dehlawi",
];

const raw = JSON.parse(
  readFileSync(join(repoRoot(), "data", "hadith", "collections.json"), "utf8"),
) as Record<CollectionId, { books: HadithBook[] }>;

/**
 * The file came with one character broken (shown as a question mark in a box) in 76 hadith.
 * hadith-restored.json gives, for each, the words as they came and as they read, and where the letter
 * was found; the file of the collections itself stays as received.
 */
for (const r of RESTORED) {
  const hits = raw[r.collection as CollectionId].books.flatMap((b) =>
    b.h.filter((h) => h[0] === r.number && h[1].includes(r.broken)),
  );
  if (hits.length !== 1) throw new Error(`Restored letter: ${r.collection} ${r.number} not found once`);
  hits[0]![1] = hits[0]![1].replace(r.broken, () => r.restored);
}

export const COLLECTIONS: HadithCollection[] = ORDER.map((id) => ({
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
