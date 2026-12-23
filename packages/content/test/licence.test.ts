import { describe, expect, it } from "vitest";
import { displayAllowed, licenceWarnings, readLicenceRegister } from "../src";

const register = () =>
  readLicenceRegister({
    schemaVersion: 1,
    reviewedOn: "2026-12-09",
    files: [
      {
        path: "data/quran/ayahs.json",
        rights: {
          display: { value: "conditional", note: "inside the app only" },
          store: { value: "not_allowed" },
          redistribute: { value: "not_allowed" },
        },
      },
      {
        path: "data/quran/translation-en-saheeh.json",
        rights: {
          display: { value: "not_allowed" },
          store: { value: "not_allowed" },
          redistribute: { value: "not_allowed" },
        },
      },
      {
        path: "data/quran/tafsir-ar-muyassar.json",
        rights: {
          display: { value: "unknown" },
          store: { value: "unknown" },
          redistribute: { value: "unknown" },
        },
      },
    ],
  });

describe("licence register", () => {
  it("refuses a file the register marks not_allowed, whatever the source status says", () => {
    const decision = displayAllowed(register(), "data/quran/translation-en-saheeh.json");
    expect(decision.allowed).toBe(false);
    expect(decision.right).toBe("not_allowed");
  });

  it("allows a conditional right and keeps the note in the reason", () => {
    const decision = displayAllowed(register(), "data/quran/ayahs.json");
    expect(decision.allowed).toBe(true);
    expect(decision.why).toContain("inside the app only");
  });

  it("treats a file that is not in the register as unknown, not as permission granted by default", () => {
    const decision = displayAllowed(register(), "data/some/new-file.json");
    expect(decision.allowed).toBe(true);
    expect(decision.right).toBe("unknown");
    expect(decision.why).toContain("not in the licence register");
  });

  it("lists what is forbidden and what is still unknown, so the gap stays visible", () => {
    const warnings = licenceWarnings(register());
    expect(warnings.some((w) => w.includes("translation-en-saheeh") && w.includes("display"))).toBe(true);
    expect(warnings.some((w) => w.includes("ayahs.json") && w.includes("store"))).toBe(true);
    expect(warnings.some((w) => w.includes("tafsir-ar-muyassar") && w.includes("unknown"))).toBe(true);
  });

  it("rejects a register with an unknown right value instead of guessing", () => {
    expect(() =>
      readLicenceRegister({
        schemaVersion: 1,
        reviewedOn: "2026-12-09",
        files: [
          {
            path: "x.json",
            rights: {
              display: { value: "maybe" },
              store: { value: "allowed" },
              redistribute: { value: "allowed" },
            },
          },
        ],
      }),
    ).toThrow();
  });
});
