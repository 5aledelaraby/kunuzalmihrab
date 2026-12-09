import { describe, expect, it } from "vitest";
import { compareEditions } from "../src";
import {
  buildEditionLock,
  checkCanonicalLock,
  editionTexts,
  loadQuranDataset,
  readCanonicalLock,
  textChecksum,
} from "../src/node";

const ds = loadQuranDataset();

describe("canonical lock", () => {
  it("the committed dataset matches the committed lock", () => {
    const lock = readCanonicalLock();
    expect(lock).not.toBeNull();
    expect(checkCanonicalLock(ds, lock!)).toEqual([]);
  });

  it("detects a single changed character and names the surah", () => {
    const lock = readCanonicalLock()!;
    const tampered = structuredClone(ds);
    const v = tampered.ayahs.find((a) => a.key === "36:58")!;
    v.textUthmani = v.textUthmani.replace(/َ/, "ِ"); // one fatha → kasra
    const issues = checkCanonicalLock(tampered, lock);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ code: "lock.text-changed" });
    expect(issues[0]!.message).toContain("surah(s) 36");
  });

  it("detects a version mismatch", () => {
    const lock = structuredClone(readCanonicalLock()!);
    lock.editions.uthmani!.version = 2;
    expect(checkCanonicalLock(ds, lock).map((i) => i.code)).toContain("lock.version");
  });

  it("checksums are order- and content-sensitive", () => {
    const t = editionTexts(ds, "uthmani");
    expect(textChecksum(t)).toBe(buildEditionLock(ds, "uthmani", 1).sha256);
    const keys = [...t.keys()];
    expect(textChecksum(t, [...keys].reverse())).not.toBe(textChecksum(t, keys));
  });
});

describe("edition comparison", () => {
  it("reports identical editions", () => {
    const t = editionTexts(ds, "uthmani");
    const r = compareEditions(t, new Map(t));
    expect(r).toMatchObject({ identical: true, compared: 6236, changed: [] });
  });

  it("pinpoints changed, missing and extra verses with code points", () => {
    const a = editionTexts(ds, "uthmani");
    const b = new Map(a);
    b.set("1:1", (a.get("1:1") ?? "").replace("ٰ", "")); // drop a dagger alef
    b.delete("114:6");
    b.set("115:1", "x");
    const r = compareEditions(a, b);
    expect(r.identical).toBe(false);
    expect(r.onlyInA).toEqual(["114:6"]);
    expect(r.onlyInB).toEqual(["115:1"]);
    expect(r.changed[0]?.key).toBe("1:1");
    expect(r.changed[0]?.codepointsA[0]).toBe("U+0670");
  });
});

describe("adversarial changes an import could carry (review 2026-12)", () => {
  const lock = readCanonicalLock()!;
  const tamper = (key: string, f: (t: string) => string) => {
    const t = structuredClone(ds);
    const v = t.ayahs.find((a) => a.key === key)!;
    v.textUthmani = f(v.textUthmani);
    return checkCanonicalLock(t, lock).map((i) => i.message);
  };
  it.each([
    ["an invisible zero-width joiner", (t: string) => t.replace(" ", ` ${String.fromCodePoint(0x200d)}`)],
    ["Unicode normalisation (NFD)", (t: string) => t.normalize("NFD")],
    ["a trailing space", (t: string) => `${t} `],
    ["a look-alike letter (Farsi yeh for Arabic yeh)", (t: string) => t.replace("\u064a", "\u06cc")],
    ["a removed tatweel or small mark", (t: string) => t.replace(/\u0640|\u06e1|\u06e5|\u06e6/, "")],
  ])("detects %s", (_name, f) => {
    const before = editionTexts(ds, "uthmani").get("2:255")!;
    if (f(before) === before) return; // this verse has nothing of that kind to change
    expect(tamper("2:255", f).join()).toMatch(/uthmani changed in surah\(s\) 2/);
  });

  it("detects two verses swapped between surahs", () => {
    const t = structuredClone(ds);
    const a = t.ayahs.find((x) => x.key === "1:1")!;
    const b = t.ayahs.find((x) => x.key === "27:30")!;
    [a.textUthmani, b.textUthmani] = [b.textUthmani, a.textUthmani];
    expect(
      checkCanonicalLock(t, lock)
        .map((i) => i.message)
        .join(),
    ).toMatch(/surah\(s\) 1, 27/);
  });
});
