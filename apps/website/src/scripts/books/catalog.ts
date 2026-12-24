/** The list of books in the browser (data/books/catalog.json), for the front page and the search page. */
export interface Listed {
  slug: string;
  ar: string;
  en: string;
  author: { ar: string; en: string; ah: number };
  subject: string;
  base: number;
  parts: number;
  vols: number;
}
export interface Catalog {
  books: Listed[];
  /** First page of every text file. */
  starts: number[];
  stop: Set<string>;
}
interface Raw {
  books: [string, string, string, number, string, number, number, number][];
  authors: [string, string, number][];
  starts: number[];
  stop: string[];
}

let job: Promise<Catalog> | null = null;
export function catalog(v: string): Promise<Catalog> {
  job ??= fetch(`/data/books/catalog.json?v=${v}`)
    .then(async (res) => {
      if (!res.ok) throw new Error(`catalog ${res.status}`);
      const raw = (await res.json()) as Raw;
      return {
        books: raw.books.map(([slug, ar, en, a, subject, base, parts, vols]) => {
          const [an = "", ae = "", ah = 0] = raw.authors[a] ?? [];
          return { slug, ar, en, author: { ar: an, en: ae, ah }, subject, base, parts, vols };
        }),
        starts: raw.starts,
        stop: new Set(raw.stop),
      };
    })
    .catch((err: unknown) => {
      job = null;
      throw err;
    });
  return job;
}
