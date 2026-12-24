/** The names of Allah, one page each (src/lib/asmaa-pages.ts): the scholars' words come from the books. */
import { describe, expect, it } from "vitest";
import { NAMES } from "../src/lib/asmaa";
import { NAME_SLUGS, namePages } from "../src/lib/asmaa-pages";

const pages = namePages();

describe("the names of Allah", () => {
  it("has a page for each name after «الله», with what it means and where that is said", () => {
    expect(pages.map((p) => p.n)).toEqual(NAMES.slice(1).map((x) => x.n));
    expect(NAME_SLUGS.size).toBe(pages.length);
    for (const p of pages) {
      expect(p.quotes.length + (p.hadith ? 1 : 0), p.ar).toBeGreaterThan(0);
      for (const q of p.quotes) {
        expect(q.text, p.ar).not.toMatch(/⟦|⟧|\*|\s{2}|\ufffd|أخبرنا|حدثنا/);
        expect(q.href).toMatch(/^\/ar\/books\/[a-z-]+#\d+(\.\d+)?$/);
      }
    }
  });

  it("has one address, title and description per name", () => {
    for (const key of ["slug", "title", "description"] as const)
      expect(new Set(pages.map((p) => p[key])).size).toBe(pages.length);
    for (const p of pages) expect(p.slug).toMatch(/^[a-z-]+$/);
  });

  it("quotes the book as it stands", () => {
    const razzaq = pages.find((p) => p.ar === "الرزاق");
    expect(razzaq?.quotes[0]?.text).toBe("الرزاق هو المتكفل بالرزق والقائم على كل نفس بما يقيمها من قوتها");
  });
});
