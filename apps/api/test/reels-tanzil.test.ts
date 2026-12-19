import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseTanzil, tanzilAyah } from "../src/reels";

const file = readFileSync(
  new URL("../../../data/sources/tanzil-quran-uthmani-marks-1.1.txt", import.meta.url),
  "utf8",
);
const map = parseTanzil(file);

describe("Tanzil text", () => {
  const raw = new Map(
    file
      .split("\n")
      .filter((l) => l && !l.startsWith("#"))
      .map((l) => {
        const [s, a, ...r] = l.split("|");
        return [`${s}:${a}`, r.join("|")] as const;
      }),
  );
  it("has every ayah", () => {
    expect(map.size).toBe(6236);
    expect(tanzilAyah(map, "114:6")).toBe(raw.get("114:6"));
  });
  it("drops only the leading basmala from ayah 1 of surahs other than 1 and 9", () => {
    expect(tanzilAyah(map, "1:1")).toBe(raw.get("1:1"));
    expect(tanzilAyah(map, "9:1")).toBe(raw.get("9:1"));
    expect(raw.get("112:1")?.endsWith(tanzilAyah(map, "112:1"))).toBe(true);
    expect(tanzilAyah(map, "112:1").split(" ")).toHaveLength(4);
    expect(tanzilAyah(map, "2:1").split(" ")).toHaveLength(1);
    // 95:1 and 97:1 carry a different spelling of the basmala in the file; still removed whole
    expect(tanzilAyah(map, "95:1").split(" ")).toHaveLength(2);
    expect(tanzilAyah(map, "97:1").split(" ")).toHaveLength(5);
  });
  it("leaves every other ayah exactly as in the file", () => {
    let changed = 0;
    for (const [k, v] of raw) if (map.get(k) !== v) changed++;
    expect(changed).toBe(112);
  });
  it("fails loudly on a missing ayah or a bad line", () => {
    expect(() => tanzilAyah(map, "200:1")).toThrow();
    expect(() => parseTanzil("x|y|z")).toThrow();
  });
});
