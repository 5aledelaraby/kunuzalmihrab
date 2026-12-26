import { ENTITY_KINDS } from "@mihrab/knowledge-core";
import { editionTexts, textChecksum } from "@mihrab/quran/node";
import { beforeAll, describe, expect, it } from "vitest";
import {
  type EditorialError,
  EditorialRepository,
  KnowledgeRepository,
  ReviewerRegistry,
  rollbackImportRun,
  verifyChains,
} from "../src";
import { migrationFiles, migrationSafetyIssues } from "../src/node";
import { seededDatabase } from "./helpers";

let s: ReturnType<typeof seededDatabase>;
beforeAll(() => {
  s = seededDatabase();
});
const count = (sql: string) => (s.db.raw.prepare(sql).get() as { n: number }).n;

/** Test-only source, clearly fictional, used to exercise the publication path. */
function addTestSource(authority: string, license: string) {
  s.db.raw
    .exec(`INSERT OR REPLACE INTO sources (id, kind, title, retrieved_at, license_status, license_note, authority)
    VALUES ('test-source-${authority}', 'book', 'TEST SOURCE (fixture)', '2026-12-09T00:00:00Z', '${license}', 'test fixture', '${authority}')`);
  return `test-source-${authority}`;
}

describe("migration safety", () => {
  it("all migrations pass the destructive-change control", () => {
    expect(migrationSafetyIssues()).toEqual([]);
    expect(migrationFiles().map((f) => f.name)).toEqual([
      "0001_core.sql",
      "0002_quran.sql",
      "0003_audio.sql",
      "0004_knowledge_core.sql",
      "0005_quran_integrity.sql",
      "0006_hadith.sql",
      "0007_search.sql",
      "0008_approval_tracks.sql",
      "0009_quran_id_sessions.sql",
    ]);
  });

  it("flags unguarded or undeclared destructive migrations", () => {
    expect(migrationSafetyIssues([{ name: "9999_bad.sql", sql: "DROP TABLE ayahs;" }]).join()).toMatch(
      /without "-- mihrab:destructive guarded"/,
    );
    expect(
      migrationSafetyIssues([
        { name: "9998_bad.sql", sql: "-- mihrab:destructive guarded\nDROP TABLE ayahs;" },
      ]).join(),
    ).toMatch(/not guarded/);
    expect(
      migrationSafetyIssues([
        { name: "9997_bad.sql", sql: "-- mihrab:destructive guarded\nDELETE FROM ayahs;" },
      ]).join(),
    ).toMatch(/DELETE/);
  });

  it("ignores destructive words inside comments and stays fast on long comment lines", () => {
    expect(migrationSafetyIssues([{ name: "9996_ok.sql", sql: "SELECT 1; -- DROP TABLE ayahs;" }])).toEqual(
      [],
    );
    const start = performance.now();
    migrationSafetyIssues([{ name: "9995_ok.sql", sql: `SELECT 1; ${"--".repeat(50_000)}` }]);
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it("stays fast on many CREATE TRIGGER without END", () => {
    const start = performance.now();
    migrationSafetyIssues([{ name: "9994_ok.sql", sql: "CREATE TRIGGER ".repeat(20_000) }]);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

describe("entity registry", () => {
  it("registers every kind and gives every record a stable identity", () => {
    expect(count("SELECT COUNT(*) AS n FROM entity_kinds")).toBe(Object.keys(ENTITY_KINDS).length);
    expect(count("SELECT COUNT(*) AS n FROM entities WHERE kind = 'surah'")).toBe(114);
    expect(count("SELECT COUNT(*) AS n FROM entities WHERE kind = 'ayah'")).toBe(6236);
    expect(
      count(
        "SELECT COUNT(*) AS n FROM ayahs a LEFT JOIN entities e ON e.id = 'ayah:' || a.surah || ':' || a.ayah WHERE e.id IS NULL",
      ),
    ).toBe(0);
    expect(count("SELECT COUNT(*) AS n FROM entities WHERE kind = 'reciter'")).toBe(
      s.reciters.reciters.length,
    );
    expect(count("SELECT COUNT(*) AS n FROM entities WHERE kind = 'quran-edition'")).toBe(3);
    expect(count("SELECT COUNT(*) AS n FROM topics t JOIN entities e ON e.id = t.entity_id")).toBe(
      count("SELECT COUNT(*) AS n FROM topics"),
    );
  });

  it("keeps identity permanent", () => {
    expect(() => s.db.raw.exec("UPDATE entities SET id = 'ayah:999:1' WHERE id = 'ayah:1:1'")).toThrow(
      /permanent/,
    );
    expect(() => s.db.raw.exec("INSERT INTO entities (id, kind) VALUES ('surah:x', 'ayah')")).toThrow();
  });
});

describe("sacred text integrity in the database", () => {
  it("activates every edition with the checksum of its exact text", () => {
    const rows = s.db.raw
      .prepare("SELECT id, status, text_checksum AS sum, version FROM quran_editions ORDER BY id")
      .all() as { id: string; status: string; sum: string; version: number }[];
    for (const r of rows) {
      expect(r.status).toBe("active");
      expect(r.sum).toBe(textChecksum(editionTexts(s.quran, r.id)));
      // en-saheeh is at version 2 (Quran Foundation's current edition, 2026-12-11).
      expect(r.version).toBe(r.id === "en-saheeh" ? 2 : 1);
    }
  });

  it("refuses to update, delete or add canonical text of an active edition", () => {
    expect(() =>
      s.db.raw.exec("UPDATE ayah_texts SET text = 'x' WHERE ayah_id = 1 AND edition_id = 'uthmani'"),
    ).toThrow(/immutable/);
    expect(() =>
      s.db.raw.exec("DELETE FROM ayah_texts WHERE ayah_id = 1 AND edition_id = 'uthmani'"),
    ).toThrow(/cannot be deleted/);
    expect(() => s.db.raw.exec("INSERT INTO ayah_texts VALUES (1, 'en-saheeh', 'x')")).toThrow();
    expect(() => s.db.raw.exec("UPDATE quran_editions SET text_checksum = 'f' WHERE id = 'uthmani'")).toThrow(
      /locked/,
    );
    expect(() => s.db.raw.exec("UPDATE ayahs SET juz = 2 WHERE id = 1")).toThrow(/immutable/);
    expect(() => s.db.raw.exec("UPDATE surahs SET verses_count = 8 WHERE number = 1")).toThrow(/immutable/);
  });

  it("a new edition version is built as a draft, then activated with its checksum", () => {
    s.db.raw.exec(
      "INSERT INTO quran_editions (id, kind, language, name, source_id, version, supersedes) VALUES ('uthmani-v2', 'script', 'ar', 'test v2', 'quran-com-api-v4', 2, 'uthmani')",
    );
    s.db.raw.exec("INSERT INTO ayah_texts VALUES (1, 'uthmani-v2', 'test')");
    s.db.raw.exec("DELETE FROM ayah_texts WHERE edition_id = 'uthmani-v2'"); // allowed while draft
    expect(() =>
      s.db.raw.exec("UPDATE quran_editions SET status = 'active' WHERE id = 'uthmani-v2'"),
    ).toThrow(/checksum/);
    s.db.raw.exec(
      `UPDATE quran_editions SET status = 'active', text_checksum = '${"a".repeat(64)}' WHERE id = 'uthmani-v2'`,
    );
    expect(() => s.db.raw.exec("DELETE FROM quran_editions WHERE id = 'uthmani-v2'")).toThrow(/draft/);
  });
});

describe("knowledge graph", () => {
  it("returns an entity with its references", async () => {
    const k = new KnowledgeRepository(s.db, { allowUnverified: true });
    const e = await k.getEntity("quran-edition:uthmani@1");
    expect(e.module).toBe("quran");
    expect(e.references[0]).toMatchObject({ role: "primary", sourceId: "quran-com-api-v4" });
    await expect(k.getEntity("ayah:999:1")).rejects.toThrow();
  });

  it("derives structural relations from the data", async () => {
    const k = new KnowledgeRepository(s.db, { allowUnverified: true });
    const out = await k.relations("ayah:2:255", { limit: 10, offset: 0 });
    expect(out.items[0]).toMatchObject({
      predicate: "part_of",
      objectId: "surah:2",
      basis: "structural",
      direction: "out",
    });
    const surah = await k.relations("surah:2", { direction: "in", limit: 5, offset: 0 });
    expect(surah.total).toBe(286);
    expect(surah.items).toHaveLength(5);
    const rec = s.reciters.reciters[0]!.recitations[0]!;
    const recRel = await k.relations(`recitation:mp3quran-${rec.id}`, { limit: 10, offset: 0 });
    expect(recRel.items.map((i) => i.objectId)).toContain(`riwayah:mp3quran-${rec.riwayahId}`);
  });

  it("finds knowledge paths", async () => {
    const k = new KnowledgeRepository(s.db, { allowUnverified: true });
    const paths = await k.paths("ayah:2:255", "ayah:2:256");
    expect(paths[0]?.nodes).toEqual(["ayah:2:255", "surah:2", "ayah:2:256"]);
  });

  it("stores only validated, sourced relationships and rolls back an import run", async () => {
    const k = new KnowledgeRepository(s.db, { allowUnverified: true });
    await expect(
      k.addRelationship({
        subjectId: "ayah:1:1",
        predicate: "part_of",
        objectId: "surah:1",
        basis: "source",
        referenceId: 1,
      }),
    ).rejects.toThrow(/structural/);
    s.db.raw.exec(
      "INSERT INTO import_runs (dataset, manifest_sha, generated_at, records, status) VALUES ('test', 'x', '2026-12-09', 1, 'applied')",
    );
    const runId = count("SELECT MAX(id) AS n FROM import_runs");
    s.db.raw.exec(
      `INSERT INTO entities (id, kind, label_en, import_run_id) VALUES ('article:en/test-a', 'article', 'TEST A', ${runId}), ('article:en/test-b', 'article', 'TEST B', ${runId})`,
    );
    s.db.raw.exec(
      `INSERT INTO entity_references (entity_id, source_id, role, import_run_id) VALUES ('article:en/test-a', 'quran-com-api-v4', 'secondary', ${runId})`,
    );
    const refId = count("SELECT MAX(id) AS n FROM entity_references");
    const id = await k.addRelationship({
      subjectId: "article:en/test-a",
      predicate: "cites",
      objectId: "ayah:2:255",
      basis: "source",
      referenceId: refId,
    });
    s.db.raw.exec(`UPDATE relationships SET import_run_id = ${runId} WHERE id = ${id}`);
    expect(
      (await k.relations("ayah:2:255", { direction: "in", limit: 10, offset: 0 })).items.map(
        (i) => i.subjectId,
      ),
    ).toContain("article:en/test-a");
    await rollbackImportRun(s.db, runId);
    expect(count(`SELECT COUNT(*) AS n FROM entities WHERE import_run_id = ${runId}`)).toBe(0);
    expect(count(`SELECT COUNT(*) AS n FROM relationships WHERE import_run_id = ${runId}`)).toBe(0);
    expect(s.db.raw.prepare(`SELECT status FROM import_runs WHERE id = ${runId}`).get()).toEqual({
      status: "rolled_back",
    });
  });
});

describe("editorial workflow on the database", () => {
  const author = { id: "author-1", type: "human" as const };
  const editor = { id: "editor-1", type: "human" as const, role: "editor" };
  const scholar = { id: "scholar-1", type: "human" as const, role: "reviewer" };
  const owner = { id: "owner-1", type: "human" as const };

  it("enforces transitions, both review tracks, separation of duties and immutability", async () => {
    const ed = new EditorialRepository(s.db);
    const reg = new ReviewerRegistry(s.db);
    await reg.register(owner.id, "TEST OWNER (fixture)", { projectOwner: true });
    await reg.register(editor.id, "TEST EDITOR (fixture)");
    await reg.register(scholar.id, "TEST SCHOLAR (fixture)");
    await reg.register(author.id, "TEST AUTHOR (fixture)");
    const editorCred = await reg.addCredential({
      reviewerId: editor.id,
      track: "editorial",
      credential: "test",
      evidenceRef: "test",
      verifiedBy: owner.id,
    });
    const scholarCred = await reg.addCredential({
      reviewerId: scholar.id,
      track: "scholarly",
      discipline: "tafsir",
      credential: "test",
      evidenceRef: "test",
      verifiedBy: owner.id,
    });
    const { id, entityId } = await ed.createItem({
      type: "tafsir",
      slug: "test-item",
      language: "en",
      nature: "editorial_explanation",
      title: "TEST ITEM (fixture)",
      body: "test body",
      author,
    });
    await expect(ed.transition(id, "published", editor)).rejects.toThrow(/not allowed/);
    await ed.transition(id, "unverified", author);
    await ed.assign(id, scholar.id, editor, "reviewer");
    await ed.transition(id, "under_review", editor);
    await expect(ed.transition(id, "reviewed", scholar)).rejects.toThrow(/track/);
    await ed.transition(id, "reviewed", scholar, { track: "scholarly", credentialId: scholarCred });
    await expect(ed.approve(id, author, { track: "editorial", credentialId: editorCred })).rejects.toThrow(
      /separation of duties/,
    );
    await expect(
      ed.approve(id, { id: "llm", type: "ai_assistant" }, { track: "editorial", credentialId: editorCred }),
    ).rejects.toThrow(/human/);
    await expect(ed.approve(id, editor, { track: "scholarly", credentialId: editorCred })).rejects.toThrow(
      /no active scholarly credential/,
    );
    const blocked = await ed
      .approve(id, scholar, { track: "scholarly", credentialId: scholarCred })
      .catch((e: EditorialError) => e);
    expect((blocked as EditorialError).blockers.join()).toContain('missing required field "edition"');

    // Changes are requested, the author supplies a version with the required fields in draft.
    await ed.transition(id, "under_review", editor);
    await ed.transition(id, "draft", editor);
    await ed.addVersion(id, {
      title: "TEST ITEM v2",
      body: "test body v2",
      changeNote: "add required fields",
      fields: { tafsir_source: "test", author: "test", edition: "test", precise_reference: "2:255" },
      author,
    });
    s.db.raw.exec(
      `INSERT INTO entity_references (entity_id, source_id, role, verse_ref) VALUES ('${entityId}', '${addTestSource("authoritative", "verified")}', 'primary', '2:255')`,
    );
    await ed.recordCheck(id, "verse_reference", "passed");
    await ed.transition(id, "unverified", author);
    await ed.transition(id, "under_review", editor);
    await ed.transition(id, "reviewed", scholar, { track: "scholarly", credentialId: scholarCred });

    const first = await ed.approve(id, scholar, { track: "scholarly", credentialId: scholarCred });
    expect(first.approved).toBe(false);
    expect(first.blockers.join()).toMatch(/editorial approval/);
    const second = await ed.approve(id, editor, { track: "editorial", credentialId: editorCred });
    expect(second.approved).toBe(true);
    expect(second.note).toMatch(/do not establish religious authenticity/);
    expect(second.note).toMatch(/owner's approval is not a scholarly approval/);
    await ed.transition(id, "published", editor);
    expect(
      s.db.raw
        .prepare(`SELECT status, published_at IS NOT NULL AS stamped FROM content_items WHERE id = ${id}`)
        .get(),
    ).toEqual({ status: "published", stamped: 1 });
    expect(await ed.queue("published")).toHaveLength(1);

    expect(() => s.db.raw.exec("UPDATE editorial_reviews SET comment = 'x'")).toThrow(/immutable/);
    expect(() => s.db.raw.exec("DELETE FROM editorial_reviews")).toThrow(/immutable/);
    expect(() => s.db.raw.exec("UPDATE content_versions SET body = 'x'")).toThrow(/immutable/);
    expect(count(`SELECT COUNT(*) AS n FROM audit_events WHERE entity_id = '${id}'`)).toBe(11);
    const chains = await verifyChains(s.db);
    expect(chains.editorial_reviews.ok && chains.audit_events.ok).toBe(true);
    expect(chains.editorial_reviews.rows).toBe(11);
  });
});

describe("hadith tables enforce the model", () => {
  it("one original matn, attributed gradings, person narrators", () => {
    const x = (sql: string) => s.db.raw.exec(sql);
    const src = addTestSource("supporting", "pending");
    x(
      `INSERT INTO entities (id, kind) VALUES ('hadith-collection:test-col', 'hadith-collection'), ('hadith:test-col/test-scheme/1', 'hadith'), ('person:test-grader', 'person'), ('topic:x-not-person', 'topic')`,
    );
    x(
      `INSERT INTO hadith_collections VALUES ('test-col', 'hadith-collection:test-col', 'اختبار', 'TEST', '${src}')`,
    );
    x(`INSERT INTO hadith_numbering_schemes VALUES ('test-scheme', 'test-col', 'test', '${src}')`);
    x(
      `INSERT INTO hadiths (entity_id, collection_id, scheme_id, number) VALUES ('hadith:test-col/test-scheme/1', 'test-col', 'test-scheme', '1')`,
    );
    x(
      `INSERT INTO entity_references (entity_id, source_id, role) VALUES ('hadith:test-col/test-scheme/1', '${src}', 'primary')`,
    );
    const ref = count("SELECT MAX(id) AS n FROM entity_references");
    const h = count("SELECT MAX(id) AS n FROM hadiths");
    x(
      `INSERT INTO hadith_matn (hadith_id, language, text, is_original, reference_id) VALUES (${h}, 'ar', 'نص اختباري — ليس حديثاً', 1, ${ref})`,
    );
    expect(() =>
      x(
        `INSERT INTO hadith_matn (hadith_id, language, text, is_original, reference_id) VALUES (${h}, 'ar', 'نص آخر', 1, ${ref})`,
      ),
    ).toThrow(/UNIQUE/);
    expect(() =>
      x(
        `INSERT INTO hadith_matn (hadith_id, language, text, is_original, reference_id) VALUES (${h}, 'en', 'test', 0, ${ref})`,
      ),
    ).toThrow(/CHECK/);
    expect(() => x(`UPDATE hadith_matn SET text = 'x'`)).toThrow(/cannot be edited/);
    expect(() =>
      x(
        `INSERT INTO hadith_gradings (hadith_id, grade, grade_text, grader_entity_id, reference_id) VALUES (${h}, 'sahih', 't', 'topic:x-not-person', ${ref})`,
      ),
    ).toThrow(/CHECK/);
    x(
      `INSERT INTO hadith_gradings (hadith_id, grade, grade_text, grader_entity_id, reference_id) VALUES (${h}, 'sahih', 't', 'person:test-grader', ${ref})`,
    );
    expect(() =>
      x(
        `INSERT INTO hadith_gradings (hadith_id, grade, grade_text, grader_entity_id) VALUES (${h}, 'hasan', 't', 'person:test-grader')`,
      ),
    ).toThrow(/NOT NULL/);
  });
});

describe("search platform", () => {
  it("suggests names despite typos and transliteration", async () => {
    const { suggestNames } = await import("../src");
    const baq = await suggestNames(s.db, "albaqara", { limit: 3, allowUnverified: true });
    expect(baq[0]?.entityId).toBe("surah:2");
    const yasin = await suggestNames(s.db, "yaseen", { kinds: ["surah"], limit: 3, allowUnverified: true });
    expect(yasin.map((x) => x.entityId)).toContain("surah:36");
    const afasy = await suggestNames(s.db, "مشارى العفاسى", {
      kinds: ["reciter"],
      limit: 3,
      allowUnverified: true,
    });
    expect(afasy[0]?.entityId).toBe("reciter:mp3quran-123");
    expect(await suggestNames(s.db, "zz", { limit: 3, allowUnverified: true })).toEqual([]);
  });

  it("spells a surah's name correctly even when the database holds the source's spelling", async () => {
    const { suggestNames } = await import("../src");
    s.db.raw.exec("UPDATE entities SET label_ar = 'سورة ابراهيم' WHERE id = 'surah:14'");
    for (const typed of ["ابراهيم", "إبراهيم"]) {
      const found = await suggestNames(s.db, typed, { kinds: ["surah"], limit: 3, allowUnverified: true });
      expect(found[0]?.entityId).toBe("surah:14");
      expect(found[0]?.name).toContain("سورة إبراهيم");
    }
  });

  it("returns facets and mushaf ordering", async () => {
    const { D1QuranSearch, QuranRepository } = await import("../src");
    const search = new D1QuranSearch(s.db, new QuranRepository(s.db, { allowUnverified: true }));
    const r = await search.search({
      q: "الرحمن الرحيم",
      scope: "quran",
      mode: "phrase",
      limit: 50,
      offset: 0,
      sort: "mushaf",
      facets: true,
    });
    expect(r.hits.map((h) => h.id).slice(0, 2)).toEqual(["1:1", "1:3"]);
    expect(r.facets?.surah.find((f) => f.value === 1)?.count).toBe(2);
    expect(r.facets?.surah.reduce((n, f) => n + f.count, 0)).toBe(r.total);
  });

  it("records anonymous search statistics", async () => {
    const { recordSearch } = await import("../src");
    await recordSearch(s.db, "quran", "الرَّحْمَٰن", false);
    await recordSearch(s.db, "quran", "الرحمن", true);
    expect(
      s.db.raw.prepare("SELECT searches, zero_results AS z FROM search_stats WHERE query = 'الرحمن'").get(),
    ).toEqual({ searches: 2, z: 1 });
  });
});
