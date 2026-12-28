/**
 * Puts the library's text inside the APK.
 *
 * The app has always carried the library index (595 titles) and downloaded a book's text when it was
 * opened. This script moves a chosen part of that text into the app itself, so those books open with
 * no connection at all, and leaves the rest exactly as it was: still downloadable, still resumable.
 *
 * It mirrors apps/website/scripts/books-dist.mjs: a pack is gzip of a list of pages, the packs are
 * numbered across the segments in the manifest's own order, and a shelf's contents file holds the
 * tables of contents of the books on that shelf. The numbers written here are the same numbers the
 * app asks the site for, so `books/t/<n>.bin` in the APK and `books/t/<n>.bin` on the site are the
 * same file and the download path needs no special case.
 *
 *   node apps/android/scripts/bundle-books.mjs --mb 160
 *
 * The budget is what the packs may add to the APK, in MB. Books are taken smallest-first, so the
 * budget buys the largest number of complete books rather than a few large ones.
 */
/* global Buffer, console, process */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../../..");
const from = join(root, "data/books");
const assets = join(root, "apps/android/app/src/main/assets/books");

const args = process.argv.slice(2);
const at = args.findIndex((a) => a === "--mb" || a.startsWith("--mb="));
const budgetMb = at === -1 ? 150 : Number(args[at].includes("=") ? args[at].split("=")[1] : args[at + 1]);
const dryRun = args.includes("--dry-run");

if (!existsSync(join(from, "manifest.json"))) {
  console.log("books: no manifest, nothing bundled");
  process.exit(0);
}

const manifest = JSON.parse(readFileSync(join(from, "manifest.json"), "utf8"));

/** Every pack, in the manifest's order, with the page it starts at and the bytes it holds. */
const starts = [];
const sizes = [];
const segmentOf = [];
for (const segment of manifest.segments) {
  for (const [i, size] of segment.packs.entries()) {
    starts.push(segment.packStarts[i]);
    sizes.push(size);
    segmentOf.push(segment.id);
  }
}

const books = Object.values(manifest.books);
const startOf = (index) => starts[index];
const endOf = (index) => (index + 1 < starts.length ? starts[index + 1] : Number.MAX_SAFE_INTEGER);
const inUse = (index) => books.some((b) => b.base < endOf(index) && b.base + b.parts > startOf(index));

/** The packs that hold at least one page of a book, exactly as the app's own packsFor() reads it. */
function packsFor(book) {
  const last = book.base + book.parts;
  const out = [];
  for (let i = 0; i < starts.length; i += 1) {
    if (starts[i] < last && endOf(i) > book.base) out.push(i);
  }
  return out;
}

const rows = Object.entries(manifest.books).map(([slug, book]) => {
  const packs = packsFor(book);
  return { slug, book, packs, bytes: packs.reduce((n, i) => n + sizes[i], 0) };
});

// Smallest first: the same budget then buys the most books, which is what a reader notices.
rows.sort((a, b) => a.bytes - b.bytes || a.slug.localeCompare(b.slug));

const budget = budgetMb * 1_000_000;
const chosen = new Set();
const taken = [];
let total = 0;
for (const row of rows) {
  const missing = row.packs.filter((i) => inUse(i) && !chosen.has(i));
  const cost = missing.reduce((n, i) => n + sizes[i], 0);
  if (total + cost > budget) continue;
  missing.forEach((i) => chosen.add(i));
  total += cost;
  taken.push(row.slug);
}

/** The shelves whose contents file has to travel with the books taken from it. */
const shelves = new Set(taken.map((slug) => manifest.books[slug].shelf).filter((s) => s !== undefined));

const summary = {
  packs: [...chosen].sort((a, b) => a - b),
  shelves: [...shelves].sort((a, b) => a - b),
  books: taken,
};
console.log(
  `books: ${taken.length} of ${rows.length} bundled, ${chosen.size} packs, ${(total / 1_000_000).toFixed(1)} MB, ` +
    `${shelves.size} contents files, budget ${budgetMb} MB`,
);
if (dryRun) process.exit(0);

const packDir = join(assets, "t");
const contentsDir = join(assets, "c");
rmSync(packDir, { recursive: true, force: true });
rmSync(contentsDir, { recursive: true, force: true });
mkdirSync(packDir, { recursive: true });
mkdirSync(contentsDir, { recursive: true });

/** The bytes of one pack: the segment's text files hold its packs one after another. */
const buffers = new Map();
function segmentFiles(id) {
  const key = `files:${id}`;
  if (!buffers.has(key)) {
    const dir = join(from, `seg-${id}`);
    const files = readdirSync(dir)
      .filter((f) => /^text-\d+\.bin$/.test(f))
      .sort((a, b) => Number(/\d+/.exec(a)?.[0]) - Number(/\d+/.exec(b)?.[0]));
    buffers.set(key, { dir, files, offsets: null });
  }
  return buffers.get(key);
}

function firstIndexOf(id) {
  return starts.findIndex((s, i) => segmentOf[i] === id);
}

/** Reads one pack out of a segment's text files, which are the packs laid end to end. */
function readPack(segment, index, size) {
  const key = `pack:${segment.id}:${index}`;
  const known = buffers.get(key);
  if (known) return known;
  const { dir, files } = segmentFiles(segment.id);
  let offset = segment.packs.slice(0, index).reduce((n, s) => n + s, 0);
  let bytes = null;
  for (const file of files) {
    const buf = readFileSync(join(dir, file));
    if (offset >= buf.length) {
      offset -= buf.length;
      continue;
    }
    bytes = buf.subarray(offset, offset + size);
    break;
  }
  if (!bytes) throw new Error(`data/books: no pack ${segment.id}/${index}`);
  buffers.set(key, bytes);
  return bytes;
}

let written = 0;
for (const index of summary.packs) {
  const id = segmentOf[index];
  const segment = manifest.segments.find((s) => s.id === id);
  const withinSegment = index - firstIndexOf(id);
  const bytes = readPack(segment, withinSegment, sizes[index]);
  writeFileSync(join(packDir, `${index}.bin`), bytes);
  written += bytes.length;
}

const wanted = new Set(summary.shelves);
let shelfIndex = 0;
for (const segment of manifest.segments) {
  const first = shelfIndex;
  const last = shelfIndex + segment.shelves.length;
  if ([...wanted].some((s) => s >= first && s < last)) {
    // A segment's contents.bin holds every shelf's table of contents end to end, in order.
    const all = readFileSync(join(from, `seg-${segment.id}`, "contents.bin"));
    let offset = 0;
    let index = first;
    for (const size of segment.shelves) {
      if (wanted.has(index)) {
        writeFileSync(join(contentsDir, `${index}.bin`), all.subarray(offset, offset + size));
      }
      offset += size;
      index += 1;
    }
  }
  shelfIndex = last;
}

writeFileSync(join(assets, "bundled.json"), JSON.stringify(summary));
console.log(`books: wrote ${(written / 1_000_000).toFixed(1)} MB of packs and ${summary.shelves.length} contents files`);
