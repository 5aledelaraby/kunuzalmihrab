import { describe, expect, it } from "vitest";
import { buildFtsQuery, hasArabic, normalizeArabic, stripTashkeel, tokenize } from "../src";

describe("normalizeArabic", () => {
  it("removes tashkeel so vocalized and bare text match", () => {
    expect(normalizeArabic("الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ")).toBe("الحمد لله رب العالمين");
  });

  it("handles Uthmani orthography", () => {
    expect(normalizeArabic("ٱلرَّحْمَٰنِ")).toBe("الرحمن");
    expect(normalizeArabic("ٱلْكِتَـٰبُ")).toBe("الكتاب");
    expect(normalizeArabic("ذَٰلِكَ")).toBe("ذلك");
  });

  it("unifies alef, ya and ta marbuta variants", () => {
    expect(normalizeArabic("إبراهيم")).toBe("ابراهيم");
    expect(normalizeArabic("آمنوا")).toBe("امنوا");
    expect(normalizeArabic("هدى")).toBe("هدي");
    expect(normalizeArabic("رحمة")).toBe("رحمه");
    expect(normalizeArabic("مؤمن")).toBe("مومن");
  });

  it("can keep ta marbuta and alef maqsura when asked", () => {
    expect(normalizeArabic("رحمة هدى", { taMarbuta: false, alefMaqsura: false })).toBe("رحمة هدى");
  });

  it("turns Quranic symbols and punctuation into spaces and converts digits", () => {
    expect(normalizeArabic("لَا رَيْبَ ۛ فِيهِ ۛ هُدًى")).toBe("لا ريب فيه هدي");
    expect(normalizeArabic("آية ٢٥٥")).toBe("ايه 255");
  });

  it("lowercases Latin text", () => {
    expect(normalizeArabic("The MERCIFUL")).toBe("the merciful");
  });

  it("does not mutate input (stored text stays intact)", () => {
    const original = "بِسْمِ ٱللَّهِ";
    normalizeArabic(original);
    expect(original).toBe("بِسْمِ ٱللَّهِ");
  });

  it("stripTashkeel keeps letters", () => {
    expect(stripTashkeel("كِتَابٌ")).toBe("كتاب");
  });
});

describe("tokenize / hasArabic", () => {
  it("splits normalized text", () => {
    expect(tokenize("  قُلْ  هُوَ ٱللَّهُ أَحَدٌ ")).toEqual(["قل", "هو", "الله", "احد"]);
    expect(tokenize("   ")).toEqual([]);
  });
  it("detects Arabic", () => {
    expect(hasArabic("mercy رحمة")).toBe(true);
    expect(hasArabic("mercy")).toBe(false);
  });
});

describe("buildFtsQuery", () => {
  it("quotes tokens and adds a prefix wildcard to the last token", () => {
    expect(buildFtsQuery("الحمد لل")).toBe('"الحمد" "لل"*');
  });
  it("builds exact phrases", () => {
    expect(buildFtsQuery("رَبِّ الْعَالَمِينَ", "phrase")).toBe('"رب العالمين"');
  });
  it("neutralizes FTS operators and quotes", () => {
    const q = buildFtsQuery('mercy OR "x" NEAR(a b) * -c', "all");
    expect(q).toBe('"mercy" "or" "x" "near" "a" "b" "c"');
  });
  it("returns null for empty input", () => {
    expect(buildFtsQuery("  ؟ . ")).toBeNull();
  });
  it("caps very long queries", () => {
    const q = buildFtsQuery(Array.from({ length: 40 }, (_, i) => `w${i}`).join(" "), "all");
    expect(q?.split(" ").length).toBe(12);
  });
});

import { normalizeName, similarity, trigramQuery } from "../src";

describe("name suggestions", () => {
  it("normalizes transliterations and Arabic names", () => {
    expect(normalizeName("Al-Fātiḥah")).toBe("alfatihah");
    expect(normalizeName("Ya-Sin")).toBe("yasin");
    expect(normalizeName("الفاتحة")).toBe("الفاتحه");
  });

  it("scores typos as similar and unrelated names as different", () => {
    expect(similarity(normalizeName("Al-Baqarah"), normalizeName("albaqara"))).toBeGreaterThan(0.7);
    expect(similarity(normalizeName("مشاري العفاسي"), normalizeName("مشارى العفاسى"))).toBe(1);
    expect(similarity("alfatihah", "annas")).toBeLessThan(0.2);
  });

  it("builds a safe OR query of trigrams", () => {
    expect(trigramQuery("baqa")).toBe('"baq" OR "aqa"');
    expect(trigramQuery("ab")).toBeNull();
  });
});
