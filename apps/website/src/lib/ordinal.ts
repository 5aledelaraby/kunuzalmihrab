/** «الأول»… «الستون»: the number of a juz or a hizb in words, as people say and search it. */
const UNITS = [
  "",
  "الأول",
  "الثاني",
  "الثالث",
  "الرابع",
  "الخامس",
  "السادس",
  "السابع",
  "الثامن",
  "التاسع",
  "العاشر",
];
const TENS = ["", "", "العشرون", "الثلاثون", "الأربعون", "الخمسون", "الستون"];

export function arabicOrdinal(n: number): string {
  if (!Number.isInteger(n) || n < 1 || n > 69) throw new RangeError(`No ordinal for ${n}`);
  if (n <= 10) return UNITS[n]!;
  const unit = n % 10;
  const first = unit === 1 ? "الحادي" : UNITS[unit]!;
  if (n < 20) return `${first} عشر`;
  const tens = TENS[Math.floor(n / 10)]!;
  return unit === 0 ? tens : `${first} و${tens}`;
}
