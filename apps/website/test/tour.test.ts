/** The words of the first-visit tours (src/lib/tour) in every language of the site. */
import { LOCALES } from "@mihrab/i18n";
import { describe, expect, it } from "vitest";
import { tourWords } from "../src/lib/tour";
import { TOURS } from "../src/lib/tour/tours";

const keys = (locale: (typeof LOCALES)[number]) => Object.keys(tourWords(locale)).sort();
const said = new Set<string>(TOURS.flatMap((tour) => tour.steps.map(([, say]) => say)));

describe("first-visit tours", () => {
  it("has the words of every step in Arabic and English, and no others", () => {
    const all = [...said, "next", "done", "skip", "again"].sort();
    expect(keys("ar")).toEqual(all);
    expect(keys("en")).toEqual(all);
  });

  it("says the same things in all the other languages", () => {
    for (const locale of LOCALES.filter((l) => l !== "ar" && l !== "en"))
      expect(keys(locale), locale).toEqual(keys("fr"));
  });

  it.each(LOCALES)("keeps the bubbles short in %s", (locale) => {
    for (const [key, words] of Object.entries(tourWords(locale))) {
      expect(words.length, `${locale} ${key}`).toBeLessThanOrEqual(115);
      expect(words, `${locale} ${key}`).not.toMatch(/[<>]|\s{2}|^\s|\s$/);
    }
  });

  it("gives every tour a name of its own", () => {
    expect(new Set(TOURS.map((t) => t.id)).size).toBe(TOURS.length);
  });
});
