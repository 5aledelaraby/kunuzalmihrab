import type { Reciter } from "@mihrab/audio/dataset";
import { reciters } from "./data";

/** Well-known reciters, by a part of the name that tells each one apart in the dataset. */
const WANTED = [
  "العفاسي",
  "عبد الباسط",
  "المنشاوي",
  "الحصري",
  "السديس",
  "الشريم",
  "المعيقلي",
  "الدوسري",
  "القطامي",
  "الغامدي",
  "العجمي",
  "الشاطري",
];

export const knownReciters: Reciter[] = WANTED.flatMap((w) => {
  const r = reciters.find((x) => x.nameAr.includes(w));
  return r ? [r] : [];
});
