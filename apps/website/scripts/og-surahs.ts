/**
 * One Open Graph image per surah, built at build time and never committed.
 *
 * Owner request 2026-12-23: every surah shared on Facebook showed the same generic brand card, and
 * Facebook is where most visitors come from. Each image says which surah it is, so a share carries
 * the hook with it. The look, with the new logo on emerald, was approved by the owner on 2026-12-26.
 *
 * Rules from the owner: generated during the build (not 114 files in the repository), 1200×630,
 * under 120KB, an embedded Arabic font that renders clearly, the surah name, its number, its ayah
 * count and the site name, and less than a minute added to the build.
 *
 * Output: apps/website/public/og/surah-<number>.jpg (public/og is gitignored). A file newer than
 * everything it is made from is reused, so a rebuild does not redo the work.
 */
import { mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";
import { loadQuranDataset } from "@mihrab/quran/node";
import { cardSvg, nameSvg } from "./og-card";

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, "../../..");
const OUT = join(here, "../public/og");
const GROUND = join(here, "../assets/og/surah-ground.webp");
const FONT = join(here, "../assets/fonts/IBMPlexSansArabic-SemiBold.ttf");
const NAMES = join(ROOT, "packages/quran/src/names.ts");
const LIMIT = 120_000;

const draw = (svg: string) =>
  new Resvg(svg, {
    font: { fontFiles: [FONT], loadSystemFonts: false, defaultFontFamily: "IBM Plex Sans Arabic SemiBold" },
  });

async function jpeg(words: Buffer): Promise<Buffer> {
  const flat = await sharp(GROUND)
    .composite([{ input: words }])
    .removeAlpha()
    .png({ compressionLevel: 1 })
    .toBuffer();
  for (const quality of [90, 86, 82, 78]) {
    const file = await sharp(flat)
      .jpeg({ quality, mozjpeg: true, chromaSubsampling: quality > 86 ? "4:4:4" : "4:2:0" })
      .toBuffer();
    if (file.length < LIMIT) return file;
  }
  throw new Error(`A surah share card is over ${LIMIT} bytes`);
}

const newest = Math.max(
  ...[join(here, "og-surahs.ts"), join(here, "og-card.ts"), GROUND, FONT, NAMES].map(
    (file) => statSync(file).mtimeMs,
  ),
);
mkdirSync(OUT, { recursive: true });
const existing = new Set(readdirSync(OUT));

const started = Date.now();
let made = 0;
let skipped = 0;
let largest = 0;
for (const surah of loadQuranDataset(join(ROOT, "data/quran")).surahs) {
  const file = `surah-${surah.number}.jpg`;
  if (existing.has(file) && statSync(join(OUT, file)).mtimeMs > newest) {
    skipped++;
    continue;
  }
  const name = draw(nameSvg(surah.nameArabic)).getBBox();
  if (!name) throw new Error(`The name of surah ${surah.number} was not drawn`);
  const image = await jpeg(draw(cardSvg(surah, name)).render().asPng());
  writeFileSync(join(OUT, file), image);
  largest = Math.max(largest, image.length);
  made++;
}
console.info(
  `og: ${made} surah images written, ${skipped} reused, largest ${largest} bytes, ${Date.now() - started}ms`,
);
