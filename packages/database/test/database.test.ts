import { beforeAll, describe, expect, it } from "vitest";
import {
  ContentUnavailableError,
  D1QuranSearch,
  NotFoundError,
  QuranRepository,
  ReciterRepository,
} from "../src";
import { chunkStatements, createMigratedDatabase, insertRows, migrationFiles, sqlLiteral } from "../src/node";
import { seededDatabase } from "./helpers";

describe("migrations", () => {
  it("are numbered, ordered and apply cleanly to an empty database", () => {
    const files = migrationFiles();
    expect(files.map((f) => f.name).slice(0, 3)).toEqual([
      "0001_core.sql",
      "0002_quran.sql",
      "0003_audio.sql",
    ]);
    const db = createMigratedDatabase();
    const tables = db.raw
      .prepare("SELECT name FROM sqlite_master WHERE type IN ('table') ORDER BY name")
      .all()
      .map((r) => r.name);
    for (const t of [
      "sources",
      "content_items",
      "content_versions",
      "editorial_reviews",
      "relationships",
      "audit_events",
      "ayahs",
      "ayah_texts",
      "reciters",
      "recitations",
    ])
      expect(tables).toContain(t);
  });

  it("enforces constraints: CHECKs, foreign keys and the append-only audit log", () => {
    const { raw } = createMigratedDatabase();
    expect(() =>
      raw.exec(
        "INSERT INTO sources (id, kind, title, retrieved_at, license_status, license_note) VALUES ('x','api','t','2026-01-01','free','n')",
      ),
    ).toThrow();
    expect(() =>
      raw.exec("INSERT INTO surahs VALUES (1,'a','a','a','makkah',1,1,7,1,1,'missing-source')"),
    ).toThrow();
    expect(() =>
      raw.exec("INSERT INTO audit_events (action, entity_type, entity_id) VALUES ('test','x','1')"),
    ).toThrow(/hash chain/);
    raw.exec(
      `INSERT INTO audit_events (action, entity_type, entity_id, row_hash) VALUES ('test','x','1','${"a".repeat(64)}')`,
    );
    expect(() => raw.exec("UPDATE audit_events SET action = 'changed'")).toThrow(/append-only/);
    expect(() => raw.exec("DELETE FROM audit_events")).toThrow(/append-only/);
  });

  it("does not seed a role-permission policy before it is approved", () => {
    const { raw } = createMigratedDatabase();
    expect(raw.prepare("SELECT COUNT(*) AS n FROM role_permissions").get()).toEqual({ n: 0 });
    expect(raw.prepare("SELECT COUNT(*) AS n FROM roles").get()).toEqual({ n: 5 });
  });
});

describe("seed SQL helpers", () => {
  it("escapes literals", () => {
    expect(sqlLiteral("it's")).toBe("'it''s'");
    expect(sqlLiteral(null)).toBe("NULL");
    expect(sqlLiteral(true)).toBe("1");
    expect(() => sqlLiteral(Number.NaN)).toThrow();
  });
  it("chunks rows and files", () => {
    expect(insertRows("t", ["a"], [[1], [2], [3]], 2)).toHaveLength(2);
    expect(chunkStatements(["x".repeat(10), "y".repeat(10), "z".repeat(10)], 25)).toHaveLength(2);
  });
});

describe("repositories on the full real dataset", () => {
  let seeded: ReturnType<typeof seededDatabase>;
  beforeAll(() => {
    seeded = seededDatabase();
  });

  it("round-trips every verse text byte-for-byte", () => {
    const rows = seeded.db.raw
      .prepare(
        "SELECT a.surah, a.ayah, t.text FROM ayahs a JOIN ayah_texts t ON t.ayah_id = a.id WHERE t.edition_id = 'uthmani' ORDER BY a.id",
      )
      .all() as { surah: number; ayah: number; text: string }[];
    expect(rows).toHaveLength(6236);
    rows.forEach((r, i) => expect(r.text).toBe(seeded.quran.ayahs[i]!.textUthmani));
  });

  it("hides editions whose licence is pending unless allowed", async () => {
    await expect(
      new QuranRepository(seeded.db, { allowUnverified: false }).ayahs({ by: "surah", value: 1 }),
    ).rejects.toBeInstanceOf(ContentUnavailableError);
    const { ayahs, editions } = await new QuranRepository(seeded.db, { allowUnverified: true }).ayahs({
      by: "surah",
      value: 1,
    });
    expect(ayahs).toHaveLength(7);
    expect(editions.map((e) => e.id).sort()).toEqual(["en-saheeh", "simple", "uthmani"]);
    expect(ayahs[0]?.texts.uthmani).toBe(seeded.quran.ayahs[0]!.textUthmani);
  });

  it("in production, a verified licence alone is not enough: the edition must pass scholarly review", async () => {
    const verified = seededDatabase({ license: "verified" });
    await expect(
      new QuranRepository(verified.db, { allowUnverified: false }).ayahs({ by: "page", value: 604 }),
    ).rejects.toMatchObject({ reason: "review_pending" });
  });

  it("filters by page, juz and key, and lists surahs", async () => {
    const repo = new QuranRepository(seeded.db, { allowUnverified: true });
    expect(await repo.listSurahs()).toHaveLength(114);
    expect((await repo.getSurah(2)).versesCount).toBe(286);
    await expect(repo.getSurah(115)).rejects.toBeInstanceOf(NotFoundError);
    expect((await repo.ayahs({ by: "juz", value: 30 }, ["uthmani"])).ayahs.at(-1)?.key).toBe("114:6");
    const one = await repo.ayahs({ by: "key", surah: 2, ayah: 255 }, ["uthmani", "en-saheeh"]);
    expect(one.ayahs).toHaveLength(1);
    expect(Object.keys(one.ayahs[0]!.texts).sort()).toEqual(["en-saheeh", "uthmani"]);
  });

  it("searches Arabic without tashkeel and returns stored Uthmani text", async () => {
    const repo = new QuranRepository(seeded.db, { allowUnverified: true });
    const search = new D1QuranSearch(seeded.db, repo);
    const res = await search.search({
      q: "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ",
      scope: "quran",
      mode: "phrase",
      limit: 10,
      offset: 0,
    });
    expect(res.hits.map((h) => h.id)).toContain("1:2");
    const hit = res.hits.find((h) => h.id === "1:2");
    expect(hit?.text).toBe(seeded.quran.ayahs[1]!.textUthmani);
  });

  it("searches English translation and restricts by surah", async () => {
    const repo = new QuranRepository(seeded.db, { allowUnverified: true });
    const search = new D1QuranSearch(seeded.db, repo);
    const res = await search.search({
      q: "intercede with Him except by His permission",
      scope: "quran",
      mode: "phrase",
      limit: 50,
      offset: 0,
      surah: 2,
    });
    expect(res.hits.map((h) => h.id)).toContain("2:255");
    expect(res.hits.every((h) => h.id.startsWith("2:"))).toBe(true);
    expect(res.hits[0]?.matched).toBe("translation");
  });

  it("treats FTS operators in user input as text", async () => {
    const repo = new QuranRepository(seeded.db, { allowUnverified: true });
    const search = new D1QuranSearch(seeded.db, repo);
    await expect(
      search.search({ q: 'NEAR("x" OR *', scope: "quran", mode: "prefix", limit: 5, offset: 0 }),
    ).resolves.toBeDefined();
  });

  it("lists, filters and loads reciters", async () => {
    const repo = new ReciterRepository(seeded.db, { allowUnverified: true });
    const all = await repo.list({ limit: 1000, offset: 0 });
    expect(all.total).toBe(seeded.reciters.reciters.length);
    const someone = seeded.reciters.reciters[0]!;
    const filtered = await repo.list({ q: someone.nameAr.split(" ")[0]!, limit: 50, offset: 0 });
    expect(filtered.items.map((r) => r.id)).toContain(someone.id);
    const detail = await repo.get(someone.id);
    expect(detail.recitations[0]?.surahs).toEqual(someone.recitations[0]?.surahs);
    await expect(repo.get(999999)).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      new ReciterRepository(seeded.db, { allowUnverified: false }).list({ limit: 1, offset: 0 }),
    ).rejects.toBeInstanceOf(ContentUnavailableError);
  });
});
