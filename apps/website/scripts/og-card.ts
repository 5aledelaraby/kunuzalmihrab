/** The words of a surah's share card, as an SVG to lay over assets/og/surah-ground.webp. No Quran text. */
const RIGHT = 1130;
const WIDEST = 530;
const FAMILY = "IBM Plex Sans Arabic SemiBold";

export interface CardSurah {
  number: number;
  nameArabic: string;
  versesCount: number;
  revelationPlace: "makkah" | "madinah";
}
export interface Box {
  x: number;
  width: number;
}

const ar = (n: number) => n.toLocaleString("ar-EG", { useGrouping: false });

/** Three to ten take the plural, and so do 103 to 110; the rest take the singular. */
export const verses = (n: number) => `${ar(n)} ${n % 100 >= 3 && n % 100 <= 10 ? "آيات" : "آية"}`;

const text = (x: number, y: number, size: number, fill: string, words: string, anchor = "end") =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" font-family="${FAMILY}">${words}</text>`;
const svg = (inside: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">${inside}</svg>`;

/** The gold star behind the number: eight points, a little soft. */
function star(cx: number, cy: number, radius: number): string {
  const soft = radius * 0.05;
  const points = Array.from({ length: 16 }, (_, i) => {
    const r = (radius - soft) * (i % 2 === 0 ? 1 : 0.765);
    const a = (Math.PI * i) / 8;
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  });
  return `<polygon points="${points.join(" ")}" fill="#F7AC1F" stroke="#F7AC1F" stroke-width="${soft * 2}" stroke-linejoin="round"/>`;
}

const NAME_SIZE = 176;
/** The name alone at its full size; its box tells `cardSvg` how far to shrink and shift it. */
export const nameSvg = (name: string) => svg(text(RIGHT, 424, NAME_SIZE, "#FFFFFF", name));

export function cardSvg(surah: CardSurah, name: Box): string {
  const scale = Math.min(1, WIDEST / name.width);
  const shift = (RIGHT - name.x - name.width) * scale; // the letters themselves end on the right line
  const place = surah.revelationPlace === "makkah" ? "مكية" : "مدنية";
  const small = surah.number >= 100;
  return svg(
    text(RIGHT, 236, 54, "#BFE9E0", "سورة") +
      text(+(RIGHT + shift).toFixed(2), 424, +(NAME_SIZE * scale).toFixed(2), "#FFFFFF", surah.nameArabic) +
      star(1084, 532, 46) +
      text(1084, small ? 543.8 : 546.4, small ? 32 : 40, "#04332E", ar(surah.number), "middle") +
      text(1014, 547, 42, "#FFFFFF", `${place}، ${verses(surah.versesCount)}`),
  );
}
