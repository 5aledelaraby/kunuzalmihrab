import { describe, expect, it } from "vitest";
import { verifyReciters } from "../src/dataset";
import { loadRecitersDataset } from "../src/node";

describe("reciter dataset (real data)", () => {
  const ds = loadRecitersDataset();

  it("loads with valid checksums and provenance", () => {
    expect(ds.reciters.length).toBeGreaterThan(100);
    expect(ds.manifest.sources[0]?.id).toBe("mp3quran-api-v3");
  });

  it("passes referential integrity checks", () => {
    expect(verifyReciters(ds.reciters, ds.riwayat)).toEqual([]);
  });

  it("detects broken references", () => {
    const broken = structuredClone(ds.reciters.slice(0, 2));
    broken[1]!.id = broken[0]!.id;
    broken[0]!.recitations[0]!.riwayahId = 9999;
    const codes = verifyReciters(broken, ds.riwayat).map((i) => i.code);
    expect(codes).toContain("reciter.duplicate");
    expect(codes).toContain("recitation.riwayah");
  });
});
