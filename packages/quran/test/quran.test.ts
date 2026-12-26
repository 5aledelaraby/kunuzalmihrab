import { describe, expect, it } from "vitest";
import {
  QURAN_TOTALS,
  buildDivisionIndex,
  correctSurahName,
  divisionMarkers,
  groupBySurah,
  parseVerseRange,
  parseVerseRef,
  verifyQuranDataset,
  verifyTranslation,
  verseAnchor,
  verseCountsOf,
  type Ayah,
} from "../src";
import { loadQuranDataset } from "../src/node";

const ds = loadQuranDataset();
const counts = verseCountsOf(ds.surahs);

describe("Quran dataset integrity (real imported data)", () => {
  it("loads with valid checksums and provenance", () => {
    expect(ds.manifest.sources.length).toBeGreaterThan(0);
    expect(ds.manifest.crossChecks.filter((c) => c.status === "failed")).toEqual([]);
  });

  it("passes every mandatory structural check", () => {
    expect(verifyQuranDataset(ds.surahs, ds.ayahs)).toEqual([]);
  });

  it("has a complete English translation without markup", () => {
    for (const t of ds.translations) expect(verifyTranslation(t, ds.ayahs)).toEqual([]);
  });

  it("matches the totals of the Hafs count", () => {
    expect(ds.surahs).toHaveLength(QURAN_TOTALS.surahs);
    expect(ds.ayahs).toHaveLength(QURAN_TOTALS.ayahs);
  });

  it("keeps sacred text exactly as received (no edition transforms on scripts)", () => {
    for (const e of ds.manifest.editions.filter((x) => x.kind === "script")) expect(e.transforms).toEqual([]);
  });

  it("records the open sajdah question for scholarly review instead of resolving it", () => {
    const item = ds.manifest.reviewItems.find((r) => r.topic === "sajdah-positions");
    if (item) expect(item.positions.length).toBeGreaterThanOrEqual(2);
  });
});

describe("surah names", () => {
  it("are shown with the correct hamza, in a bare name and in a label", () => {
    const name = (n: number) => ds.surahs[n - 1]?.nameArabic;
    expect([14, 76, 82, 84].map(name)).toEqual(["إبراهيم", "الإنسان", "الانفطار", "الانشقاق"]);
    expect(correctSurahName(14, "سورة ابراهيم — Surah Ibrahim")).toBe("سورة إبراهيم — Surah Ibrahim");
    expect(correctSurahName(14, "إبراهيم")).toBe("إبراهيم");
    expect(correctSurahName(2, "البقرة")).toBe("البقرة");
  });
});

describe("integrity checks catch corruption", () => {
  const mutate = (fn: (a: Ayah[]) => void) => {
    const copy = structuredClone(ds.ayahs);
    fn(copy);
    return verifyQuranDataset(ds.surahs, copy).map((i) => i.code);
  };

  it("missing verse", () => expect(mutate((a) => a.splice(100, 1))).toContain("ayah.count"));
  it("duplicate verse", () => expect(mutate((a) => (a[5] = { ...a[4]! }))).toContain("ayah.duplicate"));
  it("Latin text injected", () =>
    expect(mutate((a) => (a[0]!.textUthmani += " lorem"))).toContain("textUthmani.latin"));
  it("empty text", () => expect(mutate((a) => (a[3]!.textSimple = "123"))).toContain("textSimple.empty"));
  it("broken juz order", () => expect(mutate((a) => (a[10]!.juz = 5))).toContain("juz.order"));
  it("markup in text", () =>
    expect(mutate((a) => (a[2]!.textUthmani += "<b>"))).toContain("textUthmani.markup"));
});

describe("verse references", () => {
  it("parses and validates against real verse counts", () => {
    expect(parseVerseRef("2:255", counts)).toEqual({ ok: true, value: { surah: 2, ayah: 255 } });
    expect(parseVerseRange("2:255-257", counts)).toEqual({
      ok: true,
      value: { surah: 2, from: 255, to: 257 },
    });
    expect(parseVerseRef("1:8", counts).ok).toBe(false);
    expect(parseVerseRef("115:1", counts).ok).toBe(false);
    expect(parseVerseRef("0:1", counts).ok).toBe(false);
    expect(parseVerseRange("2:10-5", counts).ok).toBe(false);
    expect(parseVerseRef("abc", counts).ok).toBe(false);
  });

  it("builds anchors", () => expect(verseAnchor({ surah: 2, ayah: 255 })).toBe("v2-255"));
});

describe("navigation from data", () => {
  it("builds 30 juz, 60 hizb, 240 quarters and 604 pages", () => {
    expect(buildDivisionIndex(ds.ayahs, "juz")).toHaveLength(30);
    expect(buildDivisionIndex(ds.ayahs, "hizb")).toHaveLength(60);
    expect(buildDivisionIndex(ds.ayahs, "rub")).toHaveLength(240);
    const pages = buildDivisionIndex(ds.ayahs, "page");
    expect(pages).toHaveLength(604);
    expect(pages.reduce((n, p) => n + p.verseCount, 0)).toBe(6236);
    expect(pages[0]?.start).toEqual({ surah: 1, ayah: 1 });
  });

  it("groups a page by surah", () => {
    const lastPage = ds.ayahs.filter((a) => a.page === 604);
    expect(groupBySurah(lastPage).map((g) => g.surah)).toEqual([112, 113, 114]);
  });

  it("marks where divisions begin inside a surah", () => {
    const baqarah = ds.ayahs.filter((a) => a.surah === 2);
    const marks = divisionMarkers(
      baqarah,
      ds.ayahs.find((a) => a.key === "1:7"),
    );
    const juzStarts = [...marks.entries()].filter(([, m]) => m.juz !== undefined).map(([k]) => k);
    expect(juzStarts.length).toBe(2); // juz 2 and juz 3 begin inside Al-Baqarah
  });
});
