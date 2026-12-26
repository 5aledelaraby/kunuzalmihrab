/**
 * One Open Graph image per surah, built at build time and never committed.
 *
 * Owner request 2026-12-23: every surah shared on Facebook showed the same generic brand card, and
 * Facebook is where most visitors come from. Each image says which surah it is, so a share carries
 * the hook with it.
 *
 * Rules from the owner: generated during the build (not 114 files in the repository), 1200×630,
 * under 120KB, an embedded Arabic font that renders clearly, the surah name, its number, its ayah
 * count and the site name, and less than a minute added to the build.
 *
 * Output: apps/website/public/og/surah-<number>.png (public/og is gitignored). A file newer than
 * this script and the fonts is reused, so a rebuild does not redo the work.
 */
import { mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import { loadQuranDataset } from "@mihrab/quran/node";

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, "../../..");
const OUT = join(here, "../public/og");
const FONTS = join(here, "../assets/fonts");
const ARABIC = join(FONTS, "NotoSansArabic-SemiBold.ttf");
const LATIN = join(FONTS, "LiberationSans-Regular.ttf");

const PAPER = "#ffffff";
const INK = "#15201e";
const GOLD = "#a27b31";
const EMERALD = "#075c54";
const ar = (n: number) => n.toLocaleString("ar-EG");

function svg(name: string, number: number, verses: number, place: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${PAPER}"/>
  <rect x="28" y="28" width="1144" height="574" rx="26" fill="none" stroke="${GOLD}" stroke-width="2" opacity="0.55"/>
  <rect x="44" y="44" width="1112" height="542" rx="20" fill="none" stroke="${GOLD}" stroke-width="1" opacity="0.3"/>
  <text x="600" y="168" text-anchor="middle" font-family="Noto Sans Arabic" font-size="34" fill="${GOLD}" direction="rtl">كنوز المحراب</text>
  <text x="600" y="330" text-anchor="middle" font-family="Noto Sans Arabic" font-size="120" fill="${INK}" direction="rtl">سورة ${name}</text>
  <text x="600" y="408" text-anchor="middle" font-family="Noto Sans Arabic" font-size="38" fill="${EMERALD}" direction="rtl">${place}، ${ar(verses)} آية، السورة رقم ${ar(number)}</text>
  <line x1="470" y1="452" x2="730" y2="452" stroke="${GOLD}" stroke-width="2" opacity="0.5"/>
  <text x="600" y="512" text-anchor="middle" font-family="Noto Sans Arabic" font-size="30" fill="${INK}" opacity="0.75" direction="rtl">قرآن، تفسير، استماع، حفظ</text>
  <text x="600" y="566" text-anchor="middle" font-family="Liberation Sans, Noto Sans Arabic" font-size="26" fill="${GOLD}">kunuzalmihrab.com</text>
</svg>`;
}

const newest = Math.max(
  statSync(join(here, "og-surahs.ts")).mtimeMs,
  statSync(ARABIC).mtimeMs,
  statSync(LATIN).mtimeMs,
);
mkdirSync(OUT, { recursive: true });
const existing = new Set(readdirSync(OUT));

const quran = loadQuranDataset(join(ROOT, "data/quran"));
const started = Date.now();
let made = 0;
let skipped = 0;
for (const surah of quran.surahs) {
  const file = `surah-${surah.number}.png`;
  if (existing.has(file) && statSync(join(OUT, file)).mtimeMs > newest) {
    skipped++;
    continue;
  }
  const place = surah.revelationPlace === "makkah" ? "مكية" : "مدنية";
  const png = new Resvg(svg(surah.nameArabic, surah.number, surah.versesCount, place), {
    font: {
      fontFiles: [ARABIC, LATIN],
      loadSystemFonts: false,
      defaultFontFamily: "Noto Sans Arabic",
      sansSerifFamily: "Liberation Sans",
    },
    fitTo: { mode: "width", value: 1200 },
  })
    .render()
    .asPng();
  writeFileSync(join(OUT, file), png);
  made++;
}
console.log(`og: ${made} surah images written, ${skipped} reused, ${Date.now() - started}ms`);
