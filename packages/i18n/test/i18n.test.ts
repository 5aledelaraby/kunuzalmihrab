import { describe, expect, it } from "vitest";
import {
  LOCALES,
  dirOf,
  formatDuration,
  formatNumber,
  isLocale,
  messagesFor,
  t,
  type MessageKey,
} from "../src";

describe("locales", () => {
  it("is Arabic-first and RTL for Arabic", () => {
    expect(LOCALES[0]).toBe("ar");
    expect(dirOf("ar")).toBe("rtl");
    expect(dirOf("en")).toBe("ltr");
  });

  it("validates locale codes", () => {
    expect(isLocale("ar")).toBe(true);
    expect(isLocale("fr")).toBe(true);
    expect(isLocale("xx")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });
});

describe("messages", () => {
  it("every locale defines every key with non-empty text", () => {
    const keys = Object.keys(messagesFor("ar"));
    for (const locale of LOCALES) {
      const m = messagesFor(locale);
      expect(Object.keys(m).sort()).toEqual([...keys].sort());
      for (const k of keys)
        expect((m as Record<string, string>)[k]?.trim().length, `${locale}:${k}`).toBeGreaterThan(0);
    }
  });

  it("keeps the same placeholders in every language", () => {
    const holes = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
    for (const locale of LOCALES)
      for (const [key, text] of Object.entries(messagesFor(locale)))
        expect(holes(text), `${locale}:${key}`).toEqual(holes(t("en", key as MessageKey)));
  });

  it("interpolates variables", () => {
    expect(t("en", "brand.name")).toBe("Kunuz Al Mihrab");
  });
});

describe("number formatting", () => {
  it("uses Arabic-Indic digits for Arabic without grouping", () => {
    expect(formatNumber("ar", 286)).toBe("٢٨٦");
    expect(formatNumber("ar", 6236)).toBe("٦٢٣٦");
    expect(formatNumber("en", 6236)).toBe("6236");
  });

  it("formats durations", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(65)).toBe("1:05");
    expect(formatDuration(3725)).toBe("1:02:05");
    expect(formatDuration(Number.NaN)).toBe("0:00");
  });
});
