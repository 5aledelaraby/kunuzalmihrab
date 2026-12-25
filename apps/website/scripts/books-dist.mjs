/**
 * Puts the books' files into the built site (run by "pnpm build", after Astro).
 *
 * data/books holds the texts as tools/books/import_books.py wrote them, in batches ("segments")
 * that never change once written. Here they become the small files a reader's phone asks for:
 *
 *   data/books/t/<n>.bin   text: gzip of a JSON list of pages, each a list of blocks
 *   data/books/c/<n>.bin   contents of one or more books: gzip of {slug: {toc, pages}}
 *   data/books/i/<n>.bin   the word index, one file per group of words (gzip)
 *   data/books/catalog.json  what the search page needs to know about every book
 *
 * The browser unpacks the gzip itself (src/scripts/books/store.ts), so the site stays a quarter
 * of the size it would be. Nothing is parsed here, so it adds a few seconds to the build.
 */
/* global Buffer, console, process */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { brotliDecompressSync, gzipSync } from "node:zlib";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../../..");
const from = join(root, "data/books");
const to = join(here, "../dist/data/books");
const t0 = Date.now();

if (!existsSync(join(from, "manifest.json"))) {
  console.log("books: none imported");
  process.exit(0);
}
const manifest = JSON.parse(readFileSync(join(from, "manifest.json"), "utf8"));
for (const d of ["t", "c", "i"]) mkdirSync(join(to, d), { recursive: true });

/** Page numbers and contents files still in use: a replaced copy keeps its place in the numbering only. */
const live = Object.values(manifest.books);
const used = new Set(live.map((b) => b.shelf));
const inUse = (from, to) => live.some((b) => b.base < to && b.base + b.parts > from);

let packs = 0;
let retired = 0;
let shelves = 0;
for (const s of manifest.segments) {
  const dir = join(from, `seg-${s.id}`);
  const bundles = readdirSync(dir)
    .filter((f) => /^text-\d+\.bin$/.test(f))
    .sort((a, b) => Number(/\d+/.exec(a)?.[0]) - Number(/\d+/.exec(b)?.[0]));
  let k = 0;
  let buf = readFileSync(join(dir, bundles[k]));
  let at = 0;
  for (const [i, size] of s.packs.entries()) {
    if (at === buf.length) {
      buf = readFileSync(join(dir, bundles[++k]));
      at = 0;
    }
    if (inUse(s.packStarts[i], s.packStarts[i + 1] ?? s.base + s.parts))
      writeFileSync(join(to, `t/${packs}.bin`), buf.subarray(at, at + size));
    else retired++;
    packs++;
    at += size;
  }
  if (at !== buf.length || k !== bundles.length - 1)
    throw new Error(`books: seg-${s.id} does not match its manifest`);
  const contents = readFileSync(join(dir, "contents.bin"));
  at = 0;
  for (const size of s.shelves) {
    if (used.has(shelves)) writeFileSync(join(to, `c/${shelves}.bin`), contents.subarray(at, at + size));
    shelves++;
    at += size;
  }
}

/** The words of every segment, group by group, joined into one list of places per word. */
const segments = manifest.segments.map((s) => {
  const buf = brotliDecompressSync(readFileSync(join(from, `seg-${s.id}/words.br`)));
  return { buf, at: 0 };
});
const readVarint = (b, p) => {
  let n = 0;
  let mul = 1;
  let c;
  do {
    c = b[p++];
    n += (c & 127) * mul;
    mul *= 128;
  } while (c > 127);
  return [n, p];
};
const varint = (n) => {
  const out = [];
  while (n > 127) {
    out.push((n % 128) | 128);
    n = Math.floor(n / 128);
  }
  out.push(n);
  return Buffer.from(out);
};
let words = 0;
let groups = 0;
while (segments.some((s) => s.at < s.buf.length)) {
  /** @type {Map<string, { df: number, last: number, bytes: Buffer[] }>} */
  const all = new Map();
  for (const s of segments) {
    const end = s.at + 4 + s.buf.readUInt32LE(s.at);
    let p = s.at + 4;
    while (p < end) {
      const len = s.buf[p++];
      const term = s.buf.toString("latin1", p, p + len);
      p += len;
      let df, last, size;
      [df, p] = readVarint(s.buf, p);
      [last, p] = readVarint(s.buf, p);
      [size, p] = readVarint(s.buf, p);
      let body = s.buf.subarray(p, p + size);
      p += size;
      const seen = all.get(term);
      if (!seen) {
        all.set(term, { df, last, bytes: [body] });
        continue;
      }
      // The first place of a segment is counted from 0: here it follows the segment before it.
      const [first, next] = readVarint(body, 0);
      const gap = Math.floor(first / 4) - seen.last;
      body = Buffer.concat([varint(gap * 4 + (first % 4)), body.subarray(next)]);
      seen.df += df;
      seen.last = last;
      seen.bytes.push(body);
    }
    s.at = end;
  }
  const out = [];
  for (const [term, e] of all) {
    const name = Buffer.from(term, "latin1");
    const body = e.bytes.length > 1 ? Buffer.concat(e.bytes) : e.bytes[0];
    out.push(Buffer.from([name.length]), name, varint(e.df), varint(body.length), body);
    words++;
  }
  writeFileSync(join(to, `i/${groups++}.bin`), gzipSync(Buffer.concat(out), { level: 6 }));
}

const table = (name) => {
  const [head, ...rows] = readFileSync(join(root, "tools/books", name), "utf8")
    .trimEnd()
    .split("\n");
  const keys = head.split("\t");
  return rows.map((r) => Object.fromEntries(r.split("\t").map((v, i) => [keys[i], v])));
};
const authors = table("authors.tsv");
const place = new Map(authors.map((a, i) => [a.id, i]));
const books = table("books.tsv")
  .filter((b) => manifest.books[b.slug])
  .map((b) => {
    const m = manifest.books[b.slug];
    return [b.slug, b.title_ar, b.title_en, place.get(b.author), b.subject, m.base, m.parts, m.vols];
  })
  .sort((a, b) => a[5] - b[5]);
writeFileSync(
  join(to, "catalog.json"),
  JSON.stringify({
    books,
    authors: authors.map((a) => [a.name_ar, a.name_en, Number(a.died_ah)]),
    subjects: table("subjects.tsv").map((s) => [s.id, s.name_ar, s.name_en]),
    starts: manifest.segments.flatMap((s) => s.packStarts),
    stop: [...new Set(manifest.segments.flatMap((s) => s.stop))],
  }),
);
console.log(
  `books: ${books.length} books, ${packs - retired} text files (${retired} left out), ${used.size} contents files, ${groups} index files (${words} words) in ${((Date.now() - t0) / 1000).toFixed(1)} s`,
);
