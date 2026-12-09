import { describe, expect, it } from "vitest";
import { SourceReferenceSchema, SourceSchema, isDisplayable } from "../src";
import { flattenTaxonomy, taxonomy } from "../src/taxonomy";

describe("taxonomy", () => {
  const all = flattenTaxonomy();

  it("covers the 28 pillars of the brief", () => {
    expect(taxonomy.pillars).toHaveLength(28);
  });

  it("has unique paths and bilingual names", () => {
    const paths = all.map((n) => n.path);
    expect(new Set(paths).size).toBe(paths.length);
    for (const n of all) {
      expect(/[؀-ۿ]/.test(n.ar), n.path).toBe(true);
      expect(n.en.trim().length).toBeGreaterThan(0);
    }
  });

  it("only marks a section live when it links somewhere", () => {
    for (const n of all.filter((x) => x.status === "live")) expect(n.href, n.path).toBeDefined();
  });

  it("includes the eight hadith collections from the brief", () => {
    const hadith = all.filter((n) => n.path.startsWith("hadith/collections/"));
    expect(hadith.map((n) => n.slug)).toEqual([
      "bukhari",
      "muslim",
      "abu-dawud",
      "tirmidhi",
      "nasai",
      "ibn-majah",
      "muwatta",
      "musnad-ahmad",
    ]);
  });
});

describe("provenance", () => {
  it("validates a source record", () => {
    const s = SourceSchema.parse({
      id: "quran-com-api-v4",
      kind: "api",
      title: "Quran.com API v4",
      url: "https://api.quran.com/api/v4",
      retrievedAt: "2026-12-09T05:00:00.000Z",
      licenseStatus: "pending",
      licenseNote: "Terms not yet confirmed.",
    });
    expect(s.id).toBe("quran-com-api-v4");
  });

  it("rejects malformed verse references", () => {
    expect(SourceReferenceSchema.safeParse({ sourceId: "x", verseRef: "2:255" }).success).toBe(true);
    expect(SourceReferenceSchema.safeParse({ sourceId: "x", verseRef: "two" }).success).toBe(false);
  });

  it("shows pending licences only when explicitly allowed", () => {
    expect(isDisplayable("verified", { allowUnverified: false })).toBe(true);
    expect(isDisplayable("pending", { allowUnverified: false })).toBe(false);
    expect(isDisplayable("pending", { allowUnverified: true })).toBe(true);
    expect(isDisplayable("restricted", { allowUnverified: true })).toBe(false);
  });
});
