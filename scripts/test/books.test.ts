/**
 * The books: that the word rules of the import and of the browser are the same, that the committed
 * files match their manifest, and that a page becomes the HTML it should.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  blockHtml,
  plain,
  tidy,
  tidyHeading,
  type FormatOptions,
} from "../../apps/website/src/lib/books/format";
import { matches, shardOf, tokens } from "../../apps/website/src/lib/books/words";
import { inflateGzip } from "../../apps/website/src/scripts/books/inflate";

const ROOT = resolve(import.meta.dirname, "../..");
const DATA = join(ROOT, "data/books");
const read = <T>(p: string) => JSON.parse(readFileSync(join(ROOT, p), "utf8")) as T;
const table = (name: string) => {
  const [head = "", ...rows] = readFileSync(join(ROOT, "tools/books", name), "utf8")
    .trimEnd()
    .split("\n");
  const keys = head.split("\t");
  return rows.map((r) => Object.fromEntries(r.split("\t").map((v, i) => [keys[i] ?? "", v])));
};

interface Manifest {
  segments: {
    id: string;
    base: number;
    parts: number;
    packs: number[];
    packStarts: number[];
    shelves: number[];
  }[];
  books: Record<string, { base: number; parts: number; shelf: number }>;
}
const manifest = read<Manifest>("data/books/manifest.json");

describe("looking words up", () => {
  it("does the same as the import", () => {
    const cases = read<{ text: string; tokens: string[]; shards: number[] }[]>(
      "tools/books/words.fixture.json",
    );
    for (const c of cases) {
      expect(tokens(c.text), c.text).toEqual(c.tokens);
      expect(c.tokens.map(shardOf)).toEqual(c.shards);
    }
  });
  it("finds a word with its vowel marks in the text as printed", () => {
    const text = "قال: إِنَّمَا الْأَعْمَالُ بِالنِّيَّاتِ";
    const [m] = matches(text, new Set(tokens("الأعمال")));
    expect(text.slice(m?.start, m?.end)).toBe("الْأَعْمَالُ");
  });
});

describe("the tables", () => {
  const books = table("books.tsv");
  const authors = new Set(table("authors.tsv").map((a) => a.id));
  const subjects = new Set(table("subjects.tsv").map((s) => s.id));
  it("names every book once, with an author and a subject that exist", () => {
    expect(new Set(books.map((b) => b.slug)).size).toBe(books.length);
    for (const b of books) {
      expect(b.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      // Addresses under /books that are not books.
      expect(["subject", "authors", "search"]).not.toContain(b.slug);
      expect(authors, b.slug).toContain(b.author);
      expect(subjects, b.slug).toContain(b.subject);
      for (const k of ["title_ar", "title_en", "about_ar", "about_en", "version"])
        expect(b[k], `${b.slug} ${k}`).toBeTruthy();
    }
  });
  it("has every imported book", () => {
    const known = new Set(books.map((b) => b.slug));
    for (const slug of Object.keys(manifest.books)) expect(known).toContain(slug);
  });
});

describe("the encyclopedia's topics", () => {
  interface Found {
    topics: Record<
      string,
      { chapters: [string, string, number, number][]; quote: [string, number, number, string] | null }
    >;
    surahs: Record<string, [string, number, number][]>;
  }
  const found = read<Found>("data/books/topics.json");
  const topics = table("topics.tsv");
  it("each have a section, a name in both languages and somewhere to lead", () => {
    const sections = new Set(table("topic-sections.tsv").map((s) => s.id));
    expect(new Set(topics.map((t) => t.slug)).size).toBe(topics.length);
    for (const t of topics) {
      expect(sections, t.slug).toContain(t.section);
      expect(t.name_ar && t.name_en, t.slug).toBeTruthy();
      expect(["tafsir"]).not.toContain(t.slug);
      const n = found.topics[t.slug ?? ""]?.chapters.length ?? 0;
      expect(n + (t.links ? 1 : 0), `${t.slug} leads nowhere`).toBeGreaterThan(0);
    }
  });
  it("lead only to places the books have", () => {
    const places = [
      ...Object.values(found.topics).flatMap((t) => [
        ...t.chapters.map((c) => [c[0], c[2]] as const),
        ...(t.quote ? [[t.quote[0], t.quote[1]] as const] : []),
      ]),
      ...Object.values(found.surahs).flatMap((s) => s.map((p) => [p[0], p[1]] as const)),
    ];
    for (const [slug, part] of places) {
      const b = manifest.books[slug];
      expect(b, slug).toBeDefined();
      expect(part).toBeLessThan(b?.parts ?? 0);
    }
    expect(Object.keys(found.surahs)).toHaveLength(114);
  });
});

describe("the imported files", () => {
  it("follow one another, with every book in its own pages", () => {
    let next = 0;
    for (const s of manifest.segments) {
      expect(s.base).toBe(next);
      expect(s.packStarts).toHaveLength(s.packs.length);
      next += s.parts;
    }
    // Page numbers between two books are of a copy that a better one replaced: they are not used again.
    let at = 0;
    for (const [slug, b] of Object.entries(manifest.books).sort((x, y) => x[1].base - y[1].base)) {
      expect(b.base, slug).toBeGreaterThanOrEqual(at);
      at = b.base + b.parts;
    }
    expect(at).toBeLessThanOrEqual(next);
  });
  for (const s of manifest.segments)
    it(`segment ${s.id} holds what its manifest says`, () => {
      const dir = join(DATA, `seg-${s.id}`);
      const bundles = readdirSync(dir)
        .filter((f) => f.startsWith("text-"))
        .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
        .map((f) => readFileSync(join(dir, f)));
      // Cloudflare takes files up to 25 MiB; GitHub warns at 50 MB.
      for (const b of bundles) expect(b.length).toBeLessThan(25 * 1024 * 1024);
      const all = Buffer.concat(bundles);
      expect(all.length).toBe(s.packs.reduce((a, b) => a + b, 0));
      // The first, the last and a few files between them unpack to the pages they should hold.
      let from = 0;
      s.packs.forEach((size, i) => {
        if (i % 97 === 0 || i === s.packs.length - 1) {
          const pages = JSON.parse(gunzipSync(all.subarray(from, from + size)).toString()) as string[][];
          expect(pages).toHaveLength((s.packStarts[i + 1] ?? s.base + s.parts) - (s.packStarts[i] ?? 0));
          for (const blocks of pages) for (const b of blocks) expect(b).toMatch(/^[1-5pv]/);
        }
        from += size;
      });
    });
  it("unpack the same without the browser's own gzip", () => {
    const s = manifest.segments[0];
    if (!s) return;
    const first = readFileSync(join(DATA, `seg-${s.id}/text-0.bin`)).subarray(0, s.packs[0]);
    expect(Buffer.from(inflateGzip(new Uint8Array(first))).equals(gunzipSync(first))).toBe(true);
  });
});

describe("a page as HTML", () => {
  const o: FormatOptions = {
    vols: 2,
    digits: String,
    volume: "الجزء",
    page: "صفحة",
    suras: ["الفاتحة", "البقرة"],
    ayas: [7, 286],
    quran: "/ar/quran",
  };
  it("shows printed page numbers without putting them in what is copied", () => {
    const b = "pالحمد لله ⟦2:15⟧ رب العالمين";
    expect(blockHtml(b, 3, o)).toContain('data-v="2" data-p="15"');
    expect(plain(b)).toBe("الحمد لله رب العالمين");
  });
  it("leaves out the numbers of notes that are not in the text, and no other number", () => {
    expect(tidy('كل يسير لما خلق له"1. وقال «2» الشرط2 عند الأكثر3')).toBe(
      'كل يسير لما خلق له". وقال الشرط عند الأكثر',
    );
    for (const kept of [
      "سنة15 ، ص33 ، سنة187 وقيل 188",
      "[البقرة: من الآية115]",
      "(الفرقان29: 28)",
      "النساء15 - 151",
      "{كل أولئك كان عنه مسؤولا} الإسراء36. وعلى",
      "فهذ1 قول الخليل",
      "مسألة61: وإن أقر",
      "{يومئذ يصدعون} [الروم43]",
      "12 - باب",
      "و442 - عن عبد الله",
      "وعدتهم 313 رجلا، منهم 77",
    ])
      expect(tidy(kept)).toBe(kept);
    expect(tidyHeading("كتاب الجنائز ) 1")).toBe("كتاب الجنائز");
    expect(tidyHeading("( 9 كتاب الزكاة )")).toBe("( 9 كتاب الزكاة )");
    expect(blockHtml("pالحمد لله2 ⟦2:15⟧ رب", 0, o)).toContain('data-v="2" data-p="15"');
  });
  it("never lets a text write markup", () => {
    expect(blockHtml('p<img src=x> & "x"', 0, o)).toContain("&lt;img src=x&gt; &amp; &quot;x&quot;");
  });
  it("links a named ayah to its page, and nothing else in brackets", () => {
    expect(blockHtml("p[البقرة: 255]", 0, o)).toContain('href="/ar/quran/2/255"');
    expect(blockHtml("p[الحديث: 255]", 0, o)).not.toContain("href");
    // An ayah the surah does not have: a slip in the printed book.
    expect(blockHtml("p[البقرة: 461]", 0, o)).not.toContain("href");
  });
  it("keeps the two halves of a line of verse apart", () => {
    const html = blockHtml("vبدأت ببسم الله في النظم أولا ... تبارك رحمانا رحيما وموئلا", 0, o);
    expect(html.match(/<span>/g)).toHaveLength(2);
  });
});
