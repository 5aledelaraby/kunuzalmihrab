/** The books' files in the browser: downloading, unpacking and keeping them (see scripts/books-dist.mjs). */
import { tidyHeading } from "../../lib/books/format";
import { inflateGzip } from "./inflate";

/** A heading: [level, title, page, block]. */
export type Heading = [number, string, number, number];
export interface Contents {
  toc: Heading[];
  /** Volume and page of the printed edition at which each page here begins. */
  pages: [number, number][];
}
/** Where a book's text is: its first page in the whole library, and the first page of each file. */
export interface Place {
  slug: string;
  base: number;
  parts: number;
  vols: number;
  shelf: number;
  /** [file number, first page (library-wide)] of every file that holds a page of this book. */
  packs: [number, number][];
  /** Changes when books are added. */
  v: string;
}

/** Books the reader asked to keep; the service worker leaves this cache alone. */
export const KEPT = "kunuz-books";
export const address = {
  text: (n: number, v: string) => `/data/books/t/${n}.bin?v=${v}`,
  contents: (n: number, v: string) => `/data/books/c/${n}.bin?v=${v}`,
  words: (n: number, v: string) => `/data/books/i/${n}.bin?v=${v}`,
};

async function unpack(res: Response): Promise<ArrayBuffer> {
  const packed = await res.arrayBuffer();
  if (typeof DecompressionStream === "function") {
    const out = new Response(packed).body?.pipeThrough(new DecompressionStream("gzip"));
    if (out) return new Response(out).arrayBuffer();
  }
  return inflateGzip(new Uint8Array(packed));
}

/** From the kept books first (whatever version was kept), then from the site. */
async function load(url: string): Promise<Response> {
  if ("caches" in globalThis) {
    try {
      const kept = await caches.match(url, { cacheName: KEPT, ignoreSearch: true });
      if (kept) return kept;
    } catch (err) {
      console.warn("[kunuz-al-mihrab] kept books unavailable", err);
    }
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res;
}

const recent = new Map<string, Promise<unknown>>();
function once<T>(url: string, read: (b: ArrayBuffer) => T, keep = 12): Promise<T> {
  const had = recent.get(url) as Promise<T> | undefined;
  if (had) {
    recent.delete(url);
    recent.set(url, had);
    return had;
  }
  const job = load(url)
    .then(unpack)
    .then(read)
    .catch((err: unknown) => {
      recent.delete(url);
      throw err;
    });
  recent.set(url, job);
  for (const k of recent.keys()) {
    if (recent.size <= keep) break;
    recent.delete(k);
  }
  return job;
}

const text = new TextDecoder();
const json = <T>(b: ArrayBuffer) => JSON.parse(text.decode(b)) as T;
const shelf = (b: ArrayBuffer) => {
  const all = json<Record<string, Contents>>(b);
  for (const c of Object.values(all)) for (const h of c.toc) h[1] = tidyHeading(h[1]);
  return all;
};

export async function contentsOf(place: Place): Promise<Contents> {
  const c = (await once(address.contents(place.shelf, place.v), shelf))[place.slug];
  if (!c) throw new Error(`no contents for ${place.slug}`);
  return c;
}

/** The blocks of one page, by its number in the whole library. */
export async function pageAt(gid: number, packs: readonly [number, number][], v: string): Promise<string[]> {
  let i = packs.length - 1;
  while (i > 0 && (packs[i]?.[1] ?? 0) > gid) i--;
  const [file, first] = packs[i] ?? [0, 0];
  const pages = await once(address.text(file, v), json<string[][]>);
  return pages[gid - first] ?? [];
}

export const pageOf = (place: Place, part: number) => pageAt(place.base + part, place.packs, place.v);

/** Asks for the file of a page early, so that turning to it is instant. */
export function warm(place: Place, part: number) {
  if (part >= 0 && part < place.parts) pageOf(place, part).catch(() => undefined);
}

export const wordFile = (n: number, v: string) => once(address.words(n, v), (b) => new Uint8Array(b), 16);

export async function isKept(place: Place): Promise<boolean> {
  if (!("caches" in globalThis)) return false;
  try {
    const box = await caches.open(KEPT);
    const last = place.packs[place.packs.length - 1];
    if (!last) return false;
    const found = await Promise.all(
      [address.contents(place.shelf, place.v), address.text(last[0], place.v)].map((u) =>
        box.match(u, { ignoreSearch: true }),
      ),
    );
    return found.every(Boolean);
  } catch {
    return false;
  }
}

/** Keeps a whole book on this device, telling how far it got (0 to 1). */
export async function keep(place: Place, page: string, told: (done: number) => void): Promise<void> {
  const box = await caches.open(KEPT);
  const files = [
    ...place.packs.map(([n]) => address.text(n, place.v)),
    address.contents(place.shelf, place.v),
  ];
  let done = 0;
  for (const url of [page, ...files]) {
    if (!(await box.match(url, { ignoreSearch: true }))) {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url}: ${res.status}`);
      await box.put(url, res);
    }
    told(++done / (files.length + 1));
  }
}

/** Lets a kept book go. Files it shares with another kept book are downloaded again when needed. */
export async function drop(place: Place, page: string): Promise<void> {
  const box = await caches.open(KEPT);
  const files = [
    page,
    ...place.packs.map(([n]) => address.text(n, place.v)),
    address.contents(place.shelf, place.v),
  ];
  await Promise.all(files.map((u) => box.delete(u, { ignoreSearch: true })));
}
