/**
 * One page of a book of the library, read when the site is built: for pages that quote a book. The
 * packs are the ones scripts/books-dist.mjs copies for the reader (gzip of a list of pages, each a
 * list of blocks: see format.ts).
 */
import { closeSync, openSync, readFileSync, readSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { BOOKS_ROOT } from "./catalog";

interface Segment {
  id: string;
  base: number;
  parts: number;
  packs: number[];
  packStarts: number[];
}
interface Manifest {
  segments: Segment[];
  books: Record<string, { segment: string; base: number; parts: number }>;
}
const dir = join(BOOKS_ROOT, "data/books");
const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")) as Manifest;
const packs = new Map<string, string[][]>();

/** The bytes of one pack: the segment's text files hold its packs one after another. */
function packOf(segment: Segment, index: number): string[][] {
  const key = `${segment.id}/${index}`;
  const known = packs.get(key);
  if (known) return known;
  const home = join(dir, `seg-${segment.id}`);
  const files = readdirSync(home)
    .filter((f) => /^text-\d+\.bin$/.test(f))
    .sort((a, b) => Number(/\d+/.exec(a)?.[0]) - Number(/\d+/.exec(b)?.[0]));
  let at = segment.packs.slice(0, index).reduce((n, size) => n + size, 0);
  for (const file of files) {
    const length = statSync(join(home, file)).size;
    if (at >= length) {
      at -= length;
      continue;
    }
    const bytes = Buffer.alloc(segment.packs[index] ?? 0);
    const fd = openSync(join(home, file), "r");
    readSync(fd, bytes, 0, bytes.length, at);
    closeSync(fd);
    const pages = JSON.parse(gunzipSync(bytes).toString("utf8")) as string[][];
    packs.set(key, pages);
    return pages;
  }
  throw new Error(`data/books: no pack ${key}`);
}

/** The blocks of page `part` (0-based) of a book. */
export function bookPage(slug: string, part: number): string[] {
  const book = manifest.books[slug];
  const segment = manifest.segments.find((s) => s.id === book?.segment);
  if (!book || !segment || part >= book.parts) throw new Error(`data/books: no page ${part} in ${slug}`);
  const page = book.base + part;
  let index = 0;
  while ((segment.packStarts[index + 1] ?? Infinity) <= page) index += 1;
  return packOf(segment, index)[page - (segment.packStarts[index] ?? 0)] ?? [];
}
