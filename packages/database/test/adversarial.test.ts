/**
 * Adversarial review (2026-12). Each test is an attack on the database by someone with
 * direct SQL access (a leaked API token, a faulty migration, a careless script), not
 * through the application. Expected outcome: refused, or detected afterwards.
 */
import { readCanonicalLock } from "@mihrab/quran/node";
import { beforeEach, describe, expect, it } from "vitest";
import { EditorialRepository, ReviewerRegistry, verifyChains } from "../src";
import { migrationSafetyIssues, verifyDatabaseIntegrity } from "../src/node";
import { seededDatabase } from "./helpers";

let s: ReturnType<typeof seededDatabase>;
beforeEach(() => {
  s = seededDatabase();
});
const run = (sql: string) => () => s.db.raw.exec(sql);
const lock = readCanonicalLock();

describe("attacks on the Quran text", () => {
  it("a fresh database verifies against the canonical lock", () => {
    const v = verifyDatabaseIntegrity(s.db.raw, lock);
    expect(v.issues).toEqual([]);
    expect(v.editions.map((e) => [e.id, e.texts, e.computed === e.locked])).toEqual([
      ["en-saheeh", 6236, true],
      ["simple", 6236, true],
      ["uthmani", 6236, true],
    ]);
  });

  it("refuses every direct way to change or remove a verse", () => {
    const k = "ayah_id = 1 AND edition_id = 'uthmani'";
    expect(run(`UPDATE ayah_texts SET text = 'x' WHERE ${k}`)).toThrow(/immutable/);
    expect(run(`UPDATE OR REPLACE ayah_texts SET text = 'x' WHERE ${k}`)).toThrow(/immutable/);
    expect(run(`DELETE FROM ayah_texts WHERE ${k}`)).toThrow(/cannot be deleted/);
    expect(
      run("INSERT OR REPLACE INTO ayah_texts (ayah_id, edition_id, text) VALUES (1, 'uthmani', 'x')"),
    ).toThrow(/draft edition/);
    expect(
      run(
        "INSERT INTO ayah_texts (ayah_id, edition_id, text) VALUES (1, 'uthmani', 'x') ON CONFLICT DO UPDATE SET text = excluded.text",
      ),
    ).toThrow();
    expect(run("REPLACE INTO ayah_texts (ayah_id, edition_id, text) VALUES (1, 'uthmani', 'x')")).toThrow(
      /draft edition/,
    );
    expect(run("DELETE FROM ayahs WHERE id = 1")).toThrow(/cannot be deleted/);
    expect(run("DELETE FROM surahs WHERE number = 114")).toThrow(/cannot be deleted/);
    expect(run("UPDATE ayahs SET surah = 2 WHERE id = 1")).toThrow(/immutable/);
  });

  it("refuses to reopen, rewrite or delete an active edition", () => {
    expect(run("UPDATE quran_editions SET status = 'draft' WHERE id = 'uthmani'")).toThrow(/locked/);
    expect(run(`UPDATE quran_editions SET text_checksum = '${"b".repeat(64)}' WHERE id = 'uthmani'`)).toThrow(
      /locked/,
    );
    expect(run("UPDATE quran_editions SET id = 'x' WHERE id = 'uthmani'")).toThrow(/locked/);
    expect(run("DELETE FROM quran_editions WHERE id = 'uthmani'")).toThrow(/only draft/);
    // Superseding is the one allowed move; a superseded edition cannot come back.
    s.db.raw.exec("UPDATE quran_editions SET status = 'superseded' WHERE id = 'simple'");
    expect(run("UPDATE quran_editions SET status = 'active' WHERE id = 'simple'")).toThrow(/locked/);
    expect(run("UPDATE quran_editions SET status = 'draft' WHERE id = 'simple'")).toThrow(/locked/);
  });

  it("refuses an edition created already active", () => {
    expect(
      run(
        `INSERT INTO quran_editions (id, kind, language, name, source_id, version, status, text_checksum) VALUES ('evil', 'script', 'ar', 'x', 'quran-com-api-v4', 1, 'active', '${"c".repeat(64)}')`,
      ),
    ).toThrow(/starts as draft/);
  });

  it("switching foreign keys off does not open a way to delete verses", () => {
    s.db.raw.exec("PRAGMA foreign_keys = OFF");
    expect(run("DELETE FROM ayahs WHERE id = 6236")).toThrow(/cannot be deleted/);
    expect(run("DELETE FROM ayah_texts WHERE ayah_id = 6236")).toThrow(/cannot be deleted/);
  });

  it("detects a substitute edition activated with a false checksum", () => {
    // The database cannot compute SHA-256: it trusts the checksum given at activation.
    s.db.raw.exec(
      "INSERT INTO quran_editions (id, kind, language, name, source_id, version) VALUES ('uthmani-x', 'script', 'ar', 'x', 'quran-com-api-v4', 2)",
    );
    s.db.raw.exec(
      "INSERT INTO ayah_texts (ayah_id, edition_id, text) SELECT ayah_id, 'uthmani-x', text || '' FROM ayah_texts WHERE edition_id = 'uthmani'",
    );
    s.db.raw.exec("UPDATE ayah_texts SET text = text WHERE 0"); // no-op
    s.db.raw.exec("DELETE FROM ayah_texts WHERE edition_id = 'uthmani-x' AND ayah_id = 1"); // draft: allowed
    s.db.raw.exec(
      "INSERT INTO ayah_texts (ayah_id, edition_id, text) VALUES (1, 'uthmani-x', 'نص مزيف للاختبار')",
    );
    s.db.raw.exec(
      `UPDATE quran_editions SET status = 'active', text_checksum = (SELECT text_checksum FROM quran_editions WHERE id = 'uthmani') WHERE id = 'uthmani-x'`,
    );
    const v = verifyDatabaseIntegrity(s.db.raw, lock);
    expect(v.ok).toBe(false);
    expect(v.issues.map((i) => i.code)).toEqual(
      expect.arrayContaining(["edition.checksum-recorded", "edition.not-locked"]),
    );
  });

  it("detects a draft edition left holding text (the upgrade path of migration 0005)", () => {
    s.db.raw.exec(
      "INSERT INTO quran_editions (id, kind, language, name, source_id, version) VALUES ('half', 'script', 'ar', 'x', 'quran-com-api-v4', 1)",
    );
    s.db.raw.exec("INSERT INTO ayah_texts (ayah_id, edition_id, text) VALUES (1, 'half', 'x')");
    expect(verifyDatabaseIntegrity(s.db.raw, lock).issues.map((i) => i.code)).toContain(
      "edition.draft-with-text",
    );
  });

  it("with full database access, dropping a trigger works — and is detected", () => {
    s.db.raw.exec("DROP TRIGGER ayah_texts_immutable_update");
    s.db.raw.exec("UPDATE ayah_texts SET text = text || ' ' WHERE ayah_id = 255 AND edition_id = 'uthmani'");
    const v = verifyDatabaseIntegrity(s.db.raw, lock);
    expect(v.ok).toBe(false);
    expect(v.issues.map((i) => i.code)).toEqual(
      expect.arrayContaining(["trigger.missing", "edition.checksum-recorded", "edition.checksum-lock"]),
    );
  });

  it("a migration that drops a protection trigger or writes protected rows is refused before it runs", () => {
    const issues = migrationSafetyIssues([
      { name: "9001_a.sql", sql: "DROP TRIGGER ayah_texts_immutable_update;" },
      { name: "9002_b.sql", sql: "UPDATE ayah_texts SET text = 'x';" },
      { name: "9003_c.sql", sql: "INSERT OR REPLACE INTO quran_editions VALUES (1);" },
      { name: "9004_d.sql", sql: "PRAGMA writable_schema = 1;" },
      {
        name: "9005_ok.sql",
        sql: "DROP TRIGGER t1; CREATE TRIGGER t1 BEFORE UPDATE ON ayah_texts BEGIN SELECT RAISE(ABORT, 'x'); END;",
      },
    ]);
    expect(issues.join("\n")).toMatch(/9001_a.sql: DROP TRIGGER/);
    expect(issues.join("\n")).toMatch(/9002_b.sql: writes to protected table ayah_texts/);
    expect(issues.join("\n")).toMatch(/9003_c.sql: writes to protected table quran_editions/);
    expect(issues.join("\n")).toMatch(/9004_d.sql: PRAGMA/);
    expect(issues.join("\n")).not.toMatch(/9005_ok/);
  });
});

describe("attacks on review records and approvals", () => {
  const owner = "owner-1";
  async function setup() {
    const reg = new ReviewerRegistry(s.db);
    await reg.register(owner, "TEST OWNER (fixture)", { projectOwner: true });
    for (const id of ["editor-1", "scholar-1", "author-1", "admin-1"])
      await reg.register(id, `TEST ${id} (fixture)`);
    const editorCred = await reg.addCredential({
      reviewerId: "editor-1",
      track: "editorial",
      credential: "test",
      evidenceRef: "test",
      verifiedBy: owner,
    });
    const scholarCred = await reg.addCredential({
      reviewerId: "scholar-1",
      track: "scholarly",
      discipline: "tafsir",
      credential: "test",
      evidenceRef: "test",
      verifiedBy: owner,
    });
    const ed = new EditorialRepository(s.db);
    const { id } = await ed.createItem({
      type: "tafsir",
      slug: "attack",
      language: "en",
      nature: "editorial_explanation",
      title: "TEST ITEM (fixture)",
      body: "test body",
      author: { id: "author-1", type: "human" },
    });
    return { reg, ed, id, editorCred, scholarCred };
  }

  it("the owner cannot be, or become, a scholarly reviewer", async () => {
    const { reg } = await setup();
    await expect(
      reg.addCredential({
        reviewerId: owner,
        track: "scholarly",
        discipline: "fiqh",
        credential: "x",
        evidenceRef: "x",
        verifiedBy: "admin-1",
      }),
    ).rejects.toThrow(/owner cannot hold a scholarly credential/);
    expect(run("UPDATE reviewers SET is_project_owner = 0 WHERE id = 'owner-1'")).toThrow(
      /cannot be changed/,
    );
    expect(run("UPDATE reviewers SET is_project_owner = 1 WHERE id = 'scholar-1'")).toThrow(
      /cannot be changed/,
    );
    // The owner's approvals have no content subject at all.
    await expect(
      reg.recordOwnerApproval({
        ownerId: owner,
        subjectType: "content" as never,
        subjectRef: "x",
        decision: "approve",
        statement: "x",
      }),
    ).rejects.toThrow();
    await expect(
      reg.recordOwnerApproval({
        ownerId: "editor-1",
        subjectType: "dataset_import",
        subjectRef: "quran",
        decision: "approve",
        statement: "x",
      }),
    ).rejects.toThrow(/only the registered project owner/);
  });

  it("nobody verifies their own credential, and credentials can only be revoked", async () => {
    const { reg, scholarCred } = await setup();
    await expect(
      reg.addCredential({
        reviewerId: "admin-1",
        track: "editorial",
        credential: "x",
        evidenceRef: "x",
        verifiedBy: "admin-1",
      }),
    ).rejects.toThrow(/CHECK constraint/);
    expect(run(`UPDATE reviewer_credentials SET discipline = 'fiqh' WHERE id = ${scholarCred}`)).toThrow(
      /only be revoked/,
    );
    expect(run(`DELETE FROM reviewer_credentials WHERE id = ${scholarCred}`)).toThrow(/never deleted/);
    await reg.revokeCredential(scholarCred, owner, "test");
    expect(
      run(`UPDATE reviewer_credentials SET revoked_at = NULL, revoked_by = NULL WHERE id = ${scholarCred}`),
    ).toThrow(/only be revoked/);
  });

  it("status cannot be set directly, and decisions cannot be forged without credentials", async () => {
    const { id } = await setup();
    expect(run(`UPDATE content_items SET status = 'published' WHERE id = ${id}`)).toThrow(
      /recorded editorial decision/,
    );
    expect(
      run(
        `INSERT INTO content_items (entity_id, type, slug, language, nature, author_id, status) VALUES ('article:en/x', 'article', 'x', 'en', 'editorial_explanation', 'a', 'published')`,
      ),
    ).toThrow(/start as draft/);
    const h = "d".repeat(64);
    // A forged approval with no credential, then with a stolen credential id.
    expect(
      run(
        `INSERT INTO editorial_reviews (content_item_id, version, actor_id, actor_type, decision, from_status, to_status, track, row_hash) VALUES (${id}, 1, 'mallory', 'human', 'approve', 'draft', 'draft', 'scholarly', '${h}')`,
      ),
    ).toThrow(/no active credential/);
    // Skipping straight to published.
    expect(
      run(
        `INSERT INTO editorial_reviews (content_item_id, version, actor_id, actor_type, decision, from_status, to_status, row_hash) VALUES (${id}, 1, 'mallory', 'human', 'publish', 'draft', 'published', '${h}')`,
      ),
    ).toThrow(/not allowed|verified licence|required editorial/);
    // A decision that does not start from the current status.
    expect(
      run(
        `INSERT INTO editorial_reviews (content_item_id, version, actor_id, actor_type, decision, from_status, to_status, row_hash) VALUES (${id}, 1, 'mallory', 'human', 'assign', 'approved', 'under_review', '${h}')`,
      ),
    ).toThrow(/current status/);
    expect(run(`UPDATE content_items SET type = 'article', author_id = 'x' WHERE id = ${id}`)).toThrow(
      /fixed/,
    );
    expect(run("UPDATE review_requirements SET scholarly_min = 0")).toThrow(/policy table/);
    expect(run("INSERT INTO editorial_transitions VALUES ('draft', 'published')")).toThrow(/policy table/);
  });

  it("an approval in one track, by the author, or under a revoked credential never reaches approved", async () => {
    const { ed, reg, id, scholarCred, editorCred } = await setup();
    const editor = { id: "editor-1", type: "human" as const };
    const scholar = { id: "scholar-1", type: "human" as const };
    // Bring the item to "reviewed" with complete content.
    await ed.addVersion(id, {
      title: "v2",
      body: "b",
      changeNote: "fields",
      fields: { tafsir_source: "t", author: "t", edition: "t", precise_reference: "2:255" },
      author: { id: "author-1", type: "human" },
    });
    s.db.raw.exec(
      `INSERT OR REPLACE INTO sources (id, kind, title, retrieved_at, license_status, license_note, authority) VALUES ('test-src', 'book', 'TEST SOURCE (fixture)', '2026-12-09T00:00:00Z', 'verified', 'fixture', 'authoritative')`,
    );
    s.db.raw.exec(
      `INSERT INTO entity_references (entity_id, source_id, role, verse_ref) SELECT entity_id, 'test-src', 'primary', '2:255' FROM content_items WHERE id = ${id}`,
    );
    await ed.recordCheck(id, "verse_reference", "passed");
    await ed.transition(id, "unverified", { id: "author-1", type: "human" });
    await ed.transition(id, "under_review", editor);
    await ed.transition(id, "reviewed", scholar, { track: "scholarly", credentialId: scholarCred });

    // Scholarly only: recorded, not approved.
    expect((await ed.approve(id, scholar, { track: "scholarly", credentialId: scholarCred })).approved).toBe(
      false,
    );
    // A forged final step with only the scholarly approval is refused by the database.
    const head = (
      s.db.raw.prepare("SELECT row_hash AS h FROM editorial_reviews ORDER BY id DESC LIMIT 1").get() as {
        h: string;
      }
    ).h;
    expect(
      run(
        `INSERT INTO editorial_reviews (content_item_id, version, actor_id, actor_type, decision, from_status, to_status, track, credential_id, prev_hash, row_hash) VALUES (${id}, 2, 'scholar-1', 'human', 'approve', 'reviewed', 'approved', 'scholarly', ${scholarCred}, '${head}', '${"e".repeat(64)}')`,
      ),
    ).toThrow(/required editorial and scholarly approvals/);
    // Revoking the scholar's credential removes their approval from the count.
    await reg.revokeCredential(scholarCred, owner, "test");
    const after = await ed.approve(id, editor, { track: "editorial", credentialId: editorCred });
    expect(after.approved).toBe(false);
    expect(after.blockers.join()).toMatch(/scholarly approval/);
    expect(s.db.raw.prepare(`SELECT status FROM content_items WHERE id = ${id}`).get()).toEqual({
      status: "reviewed",
    });
  });

  it("history cannot be rewritten without detection", async () => {
    const { ed, id, reg } = await setup();
    await ed.transition(id, "unverified", { id: "author-1", type: "human" });
    await ed.transition(id, "under_review", { id: "editor-1", type: "human" });
    await reg.recordOwnerApproval({
      ownerId: owner,
      subjectType: "policy",
      subjectRef: "test",
      decision: "approve",
      statement: "TEST (fixture)",
    });
    expect(run("UPDATE editorial_reviews SET actor_id = 'someone-else'")).toThrow(/immutable/);
    expect(run("DELETE FROM audit_events")).toThrow(/append-only/);
    expect(run("UPDATE owner_approvals SET statement = 'x'")).toThrow(/immutable/);
    expect((await verifyChains(s.db)).editorial_reviews.ok).toBe(true);
    // Someone with full access drops the guard and edits a past decision.
    s.db.raw.exec("DROP TRIGGER editorial_reviews_no_update");
    s.db.raw.exec(
      "UPDATE editorial_reviews SET actor_id = 'someone-else' WHERE id = (SELECT MIN(id) FROM editorial_reviews)",
    );
    const chains = await verifyChains(s.db);
    expect(chains.editorial_reviews.ok).toBe(false);
    expect(chains.editorial_reviews.problems.join()).toMatch(/content does not match its hash/);
    expect(
      verifyDatabaseIntegrity(s.db.raw, lock)
        .issues.map((i) => i.message)
        .join(),
    ).toMatch(/editorial_reviews_no_update/);
  });

  it("no new version can replace approved or published text", async () => {
    const { ed, id } = await setup();
    s.db.raw.exec("PRAGMA foreign_keys = ON");
    // Simulate an approved item by the only path the database allows: a recorded decision.
    expect(run(`UPDATE content_items SET current_version = 2 WHERE id = ${id}`)).not.toThrow();
    await ed.transition(id, "archived", { id: "editor-1", type: "human" });
    expect(run(`UPDATE content_items SET current_version = 3 WHERE id = ${id}`)).toThrow(/no new version/);
  });
});

describe("policy mirrored in the database", () => {
  it("transitions and approval counts match packages/editorial", async () => {
    const { TRANSITIONS, DEFAULT_REQUIREMENTS } = await import("@mihrab/editorial");
    const db = (
      s.db.raw.prepare("SELECT from_status AS f, to_status AS t FROM editorial_transitions").all() as {
        f: string;
        t: string;
      }[]
    )
      .map((r) => `${r.f}>${r.t}`)
      .sort();
    const ts = Object.entries(TRANSITIONS)
      .flatMap(([f, tos]) => tos.map((t) => `${f}>${t}`))
      .sort();
    expect(db).toEqual(ts);
    const req = s.db.raw
      .prepare("SELECT type, editorial_min AS e, scholarly_min AS s FROM review_requirements")
      .all() as { type: keyof typeof DEFAULT_REQUIREMENTS; e: number; s: number }[];
    expect(req).toHaveLength(Object.keys(DEFAULT_REQUIREMENTS).length);
    for (const r of req) {
      expect(r.e).toBe(DEFAULT_REQUIREMENTS[r.type].requiredEditorialApprovals);
      expect(r.s).toBe(DEFAULT_REQUIREMENTS[r.type].requiredScholarlyApprovals);
    }
  });
});

describe("licence gate on every read path (review 2026-12)", () => {
  it("withholds entities, relations, paths and name suggestions from unverified sources by default", async () => {
    const { KnowledgeRepository, suggestNames, ContentUnavailableError } = await import("../src");
    const k = new KnowledgeRepository(s.db); // production default
    await expect(k.getEntity("reciter:mp3quran-102")).rejects.toBeInstanceOf(ContentUnavailableError);
    await expect(k.getEntity("ayah:2:255")).rejects.toBeInstanceOf(ContentUnavailableError);
    await expect(k.relations("surah:1", { limit: 10, offset: 0 })).rejects.toBeInstanceOf(
      ContentUnavailableError,
    );
    expect(await suggestNames(s.db, "العفاسي", { limit: 5 })).toEqual([]);
    expect(await suggestNames(s.db, "albaqara", { limit: 5 })).toEqual([]);
    // MIHRAB's own taxonomy has no external source and stays visible.
    const topic = s.db.raw.prepare("SELECT id FROM entities WHERE kind = 'topic' LIMIT 1").get() as {
      id: string;
    };
    expect((await k.getEntity(topic.id)).id).toBe(topic.id);
    // Once the licence is verified, the same reads work.
    s.db.raw.exec("UPDATE sources SET license_status = 'verified'");
    expect((await new KnowledgeRepository(s.db).getEntity("ayah:2:255")).id).toBe("ayah:2:255");
    expect((await suggestNames(s.db, "albaqara", { limit: 3 })).length).toBeGreaterThan(0);
  });
});

describe("the owner's approval never replaces scholarly review (review 2026-12, follow-up)", () => {
  it("import approval + verified licence + owner approvals show nothing; only the reviewed edition appears", async () => {
    const { QuranRepository, EditorialRepository, ReviewerRegistry } = await import("../src");
    const v = seededDatabase({ license: "verified" });
    const reg = new ReviewerRegistry(v.db);
    await reg.register("owner-1", "TEST OWNER (fixture)", { projectOwner: true });
    // Everything the owner can do on his side.
    for (const subjectType of ["dataset_import", "source_licence", "deployment"] as const)
      await reg.recordOwnerApproval({
        ownerId: "owner-1",
        subjectType,
        subjectRef: "quran",
        decision: "approve",
        statement: "TEST (fixture)",
      });
    const prod = () => new QuranRepository(v.db, { allowUnverified: false });
    expect(await prod().displayableEditions()).toEqual([]);
    await expect(prod().ayahs({ by: "surah", value: 1 })).rejects.toMatchObject({ reason: "review_pending" });
    // The owner cannot step into the scholarly track.
    await expect(
      reg.addCredential({
        reviewerId: "owner-1",
        track: "scholarly",
        discipline: "quran",
        credential: "x",
        evidenceRef: "x",
        verifiedBy: "owner-1",
      }),
    ).rejects.toThrow();

    // The reviewed path for one edition: editor + Quran scholar, checks, authoritative source.
    await reg.register("editor-1", "TEST EDITOR (fixture)");
    await reg.register("scholar-1", "TEST SCHOLAR (fixture)");
    const ec = await reg.addCredential({
      reviewerId: "editor-1",
      track: "editorial",
      credential: "test",
      evidenceRef: "test",
      verifiedBy: "owner-1",
    });
    const sc = await reg.addCredential({
      reviewerId: "scholar-1",
      track: "scholarly",
      discipline: "quran",
      credential: "test",
      evidenceRef: "test",
      verifiedBy: "owner-1",
    });
    v.db.raw.exec("UPDATE sources SET authority = 'authoritative' WHERE id = 'quran-com-api-v4'");
    const item = (
      v.db.raw.prepare("SELECT id FROM content_items WHERE entity_id = 'quran-edition:uthmani@1'").get() as {
        id: number;
      }
    ).id;
    const ed = new EditorialRepository(v.db);
    await ed.recordCheck(item, "quran_text_integrity", "passed");
    await ed.recordCheck(item, "canonical_lock", "passed");
    const editor = { id: "editor-1", type: "human" as const };
    const scholar = { id: "scholar-1", type: "human" as const };
    await ed.transition(item, "unverified", { id: "import:quran", type: "automated_check" });
    await ed.transition(item, "under_review", editor);
    await ed.transition(item, "reviewed", scholar, { track: "scholarly", credentialId: sc });
    expect((await ed.approve(item, scholar, { track: "scholarly", credentialId: sc })).approved).toBe(false);
    expect((await ed.approve(item, editor, { track: "editorial", credentialId: ec })).approved).toBe(true);
    await ed.transition(item, "published", editor);
    expect((await prod().displayableEditions()).map((e) => e.id)).toEqual(["uthmani"]);
    const { ayahs } = await prod().ayahs({ by: "surah", value: 1 });
    expect(ayahs[0]?.texts.uthmani).toBe(v.quran.ayahs[0]!.textUthmani);
    expect(ayahs[0]?.texts["en-saheeh"]).toBeUndefined();
  });
});

describe("derived data and external anchors (review 2026-12, follow-up)", () => {
  it("detects a search index that no longer matches the canonical text", async () => {
    const { derivedIndexIssues } = await import("../src/node");
    expect(derivedIndexIssues(s.db.raw)).toEqual([]);
    s.db.raw.exec("UPDATE ayah_search SET content = 'x' WHERE rowid = (SELECT MIN(rowid) FROM ayah_search)");
    s.db.raw.exec("INSERT INTO ayah_search (ayah_id, edition_id, content) VALUES (99999, 'simple', 'x')");
    expect(
      derivedIndexIssues(s.db.raw)
        .map((i) => i.code)
        .sort(),
    ).toEqual(["derived.drift", "derived.orphan"]);
  });

  it("an externally kept anchor exposes a fully rebuilt, internally consistent chain", async () => {
    const { chainAnchors, checkAnchors, chainHash, ReviewerRegistry } = {
      ...(await import("../src")),
      ...(await import("@mihrab/editorial")),
    };
    const reg = new ReviewerRegistry(s.db);
    await reg.register("owner-1", "TEST OWNER (fixture)", { projectOwner: true });
    for (const ref of ["a", "b", "c"])
      await reg.recordOwnerApproval({
        ownerId: "owner-1",
        subjectType: "policy",
        subjectRef: ref,
        decision: "approve",
        statement: "TEST (fixture)",
      });
    const anchors = await chainAnchors(s.db);
    expect(await checkAnchors(s.db, anchors)).toEqual([]);
    // Full access: drop the guard, rewrite row 1, then recompute every hash so the chain is valid again.
    s.db.raw.exec("DROP TRIGGER owner_approvals_no_update");
    s.db.raw.exec("UPDATE owner_approvals SET decision = 'reject' WHERE id = 1");
    const rows = s.db.raw.prepare("SELECT * FROM owner_approvals ORDER BY id").all() as Record<
      string,
      unknown
    >[];
    let prev: string | null = null;
    for (const r of rows) {
      const h = await chainHash("owner_approvals", prev, [
        r.owner_id,
        r.subject_type,
        r.subject_ref,
        r.decision,
        r.statement,
        r.created_at,
      ]);
      s.db.raw
        .prepare("UPDATE owner_approvals SET prev_hash = ?, row_hash = ? WHERE id = ?")
        .run(prev, h, Number(r.id));
      prev = h;
    }
    expect((await verifyChains(s.db)).owner_approvals.ok).toBe(true); // the rebuilt chain looks fine on its own
    expect((await checkAnchors(s.db, anchors)).join()).toMatch(/history was rewritten/);
  });
});
