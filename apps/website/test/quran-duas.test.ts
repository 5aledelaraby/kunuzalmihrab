/** The duas of the Quran, one page each (src/lib/quran-duas.ts). */
import { describe, expect, it } from "vitest";
import { QURAN_DUAS, duaKeys, duasOfSurah } from "../src/lib/quran-duas";
import { STORIES } from "../src/lib/stories";
import { hadithByNumber } from "../src/lib/surah-hadith";

const bare = (text: string) =>
  text
    .replace(/[\u064b-\u065f\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/\s+/g, " ");

describe("the duas of the Quran", () => {
  // That every ayah exists is checked by the build, which has the Quran data.
  it("reads the ranges, and names only stories that are published", () => {
    const musa = QURAN_DUAS.find((d) => d.slug === "rabbi-ishrah-li-sadri")!;
    expect(duaKeys(musa)).toHaveLength(12);
    expect(duaKeys(musa)[0]).toBe("20:25");
    expect(duasOfSurah(21).map((d) => d.slug)).toEqual(["yunus", "ayyub", "zakariya"]);
    for (const dua of QURAN_DUAS) {
      for (const key of duaKeys(dua)) expect(key).toMatch(/^\d{1,3}:\d{1,3}$/);
      if (dua.story) expect(STORIES.some((s) => s.id === dua.story && s.published)).toBe(true);
    }
  });

  it("quotes a hadith only where it holds the dua's words", () => {
    const words: Record<string, string> = {
      "rabbana-atina-fid-dunya": "اتنا في الدنيا حسنة",
      "rabbana-la-tuakhidhna": "ربنا لا تواخذنا",
      hasbunallah: "حسبنا الله ونعم الوكيل",
      travel: "سبحان الذي سخر لنا هذا",
    };
    const quoted = QURAN_DUAS.filter((d) => d.hadith);
    expect(quoted.map((d) => d.slug).sort()).toEqual(Object.keys(words).sort());
    for (const dua of quoted)
      expect(bare(hadithByNumber(dua.hadith!).text).replace(/ؤ/g, "و")).toContain(words[dua.slug]);
  });

  it("has one address, name and title per dua in each language", () => {
    expect(new Set(QURAN_DUAS.map((d) => d.slug)).size).toBe(QURAN_DUAS.length);
    for (const lang of ["ar", "en"] as const)
      for (const key of ["name", "title", "about"] as const)
        expect(new Set(QURAN_DUAS.map((d) => d[lang][key])).size).toBe(QURAN_DUAS.length);
  });
});
