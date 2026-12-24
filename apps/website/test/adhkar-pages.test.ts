/** The adhkar pages' texts (src/lib/adhkar-pages.ts) are cut out of the hadith, letter for letter. */
import { describe, expect, it } from "vitest";
import { ADHKAR_PAGES, adhkarEntries, cut } from "../src/lib/adhkar-pages";

describe("adhkar by occasion", () => {
  it("finds every text in its hadith, as it stands there", () => {
    for (const page of ADHKAR_PAGES) {
      for (const e of adhkarEntries(page)) {
        expect(e.text ?? e.quran, `${page.slug}: ${e.name}`).toBeTruthy();
        if (e.text) {
          expect(e.hadith.text).toContain(e.text);
          expect(e.text).not.toContain("\ufffd");
        }
      }
    }
  });

  it("has one address, title and description per page", () => {
    for (const key of ["slug", "title", "description"] as const)
      expect(new Set(ADHKAR_PAGES.map((p) => p[key])).size).toBe(ADHKAR_PAGES.length);
  });

  it("cuts by words given without diacritics, and refuses words that are not there", () => {
    const text = 'قَالَ " اللَّهُمَّ اغْفِرْ لِي " .';
    expect(cut(text, "اللهم", "لي")).toBe("اللَّهُمَّ اغْفِرْ لِي");
    expect(cut(text, "اللهم ارحمني", "لي")).toBeUndefined();
  });
});
