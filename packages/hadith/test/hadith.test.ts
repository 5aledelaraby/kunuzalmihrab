import { describe, expect, it } from "vitest";
import { hadithEntityId, validateHadith, type HadithRecord } from "../src";

/**
 * SYNTHETIC FIXTURE. The text below is a test placeholder, not a hadith. No hadith,
 * narrator, grading or citation is fabricated: ids and names are obviously fictional.
 */
const PLACEHOLDER = "نص اختباري للتحقق من البنية — ليس حديثاً";
const fixture = (): HadithRecord => ({
  ref: { collection: "test-collection", scheme: "test-scheme", number: "1" },
  matn: [
    { language: "ar", text: PLACEHOLDER, original: true, source: { sourceId: "test-source", page: "1" } },
    {
      language: "en",
      text: "Test placeholder — not a hadith",
      original: false,
      translator: "Test Translator",
      source: { sourceId: "test-source" },
    },
  ],
  isnad: [
    {
      index: 1,
      links: [
        { position: 1, narrator: "person:test-narrator-a" },
        { position: 2, narrator: "person:test-narrator-b", transmissionTerm: "حدثنا" },
      ],
      source: { sourceId: "test-source" },
    },
  ],
  gradings: [
    {
      grade: "sahih",
      gradeText: "test wording",
      grader: "person:test-grader-a",
      source: { sourceId: "test-source" },
    },
    {
      grade: "hasan",
      gradeText: "test wording 2",
      grader: "person:test-grader-b",
      source: { sourceId: "test-source-2" },
    },
  ],
  variants: [{ collection: "test-collection", scheme: "test-scheme", number: "2" }],
});

describe("hadith model", () => {
  it("accepts a well-formed record with several attributed gradings", () => {
    expect(validateHadith(fixture())).toEqual([]);
    expect(hadithEntityId(fixture().ref)).toBe("hadith:test-collection/test-scheme/1");
  });

  it("requires every grading to name its grader and source", () => {
    const h = fixture() as unknown as { gradings: Record<string, unknown>[] };
    delete h.gradings[0]!.grader;
    expect(validateHadith(h).join()).toContain("grader");
  });

  it("requires exactly one original Arabic matn and a translator for translations", () => {
    const noOriginal = fixture();
    noOriginal.matn = noOriginal.matn.filter((m) => !m.original);
    expect(validateHadith(noOriginal).join()).toContain("exactly one original");
    const untranslated = fixture() as unknown as { matn: Record<string, unknown>[] };
    delete untranslated.matn[1]!.translator;
    expect(validateHadith(untranslated).join()).toContain("translator");
    const englishOriginal = fixture();
    englishOriginal.matn[0]!.language = "en";
    expect(validateHadith(englishOriginal).join()).toContain("original matn is Arabic");
  });

  it("keeps variants as separate records and never self-referencing", () => {
    const self = fixture();
    self.variants = [self.ref];
    expect(validateHadith(self)).toContain("a hadith cannot be its own variant");
  });

  it("requires contiguous isnad positions and person ids for narrators", () => {
    const gap = fixture();
    gap.isnad[0]!.links[1]!.position = 3;
    expect(validateHadith(gap).join()).toContain("without gaps");
    const badNarrator = fixture();
    badNarrator.isnad[0]!.links[0]!.narrator = "scholar:x";
    expect(validateHadith(badNarrator).join()).toContain("person entity id");
  });
});
