import { describe, expect, it } from "vitest";
import { brand, contrastRatio, themes, tokensToCss, type ThemeColors } from "../src";

const AA_TEXT = 4.5;
const AA_UI = 3;

/** [foreground, background, minimum ratio] pairs that the UI actually uses. */
const PAIRS: [keyof ThemeColors, keyof ThemeColors, number][] = [
  ["text", "bg", AA_TEXT],
  ["text", "surface", AA_TEXT],
  ["text", "surfaceAlt", AA_TEXT],
  ["textMuted", "bg", AA_TEXT],
  ["textMuted", "surface", AA_TEXT],
  ["link", "bg", AA_TEXT],
  ["link", "surface", AA_TEXT],
  ["onPrimary", "primary", AA_TEXT],
  ["onBand", "band", AA_TEXT],
  ["accent", "surface", AA_TEXT],
  ["quranText", "bg", 7],
  ["verseMarker", "bg", AA_UI],
  ["focus", "bg", AA_UI],
  ["danger", "surface", AA_TEXT],
];

describe("theme contrast (WCAG AA)", () => {
  for (const [name, theme] of Object.entries(themes)) {
    for (const [fg, bg, min] of PAIRS) {
      it(`${name}: ${fg} on ${bg} ≥ ${min}`, () => {
        expect(contrastRatio(theme[fg], theme[bg])).toBeGreaterThanOrEqual(min);
      });
    }
  }
});

describe("brand", () => {
  it("keeps the owner's palette of 26 December 2026", () => {
    expect(brand).toEqual({
      emerald: "#0D8374",
      deep: "#075C54",
      night: "#04332E",
      gold: "#F7AC1F",
      mint: "#6FD3C3",
    });
  });

  it("white words are legible on all of the home page", () => {
    expect(contrastRatio("#FFFFFF", brand.deep)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio("#FFFFFF", brand.emerald)).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it("gold and white are legible on the dark ground of the logo", () => {
    expect(contrastRatio(brand.gold, brand.night)).toBeGreaterThanOrEqual(AA_TEXT);
    expect(contrastRatio("#FFFFFF", brand.night)).toBeGreaterThanOrEqual(7);
  });
});

describe("css output", () => {
  it("emits light by default, the reading look and dark on request", () => {
    const css = tokensToCss();
    expect(css).toContain(`--color-bg:${themes.light.bg}`);
    expect(css).toContain(":root[data-theme=sepia]");
    expect(css).toContain(":root[data-theme=dark]");
    expect(css).toContain("--font-quran:");
  });
});
