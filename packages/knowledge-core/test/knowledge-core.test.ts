import { describe, expect, it } from "vitest";
import {
  ENTITY_KINDS,
  PREDICATES,
  PREDICATE_IDS,
  entityId,
  findPaths,
  hasAuthoritativePrimary,
  ids,
  parseEntityId,
  validateRelationship,
  type Edge,
  type EdgeProvider,
} from "../src";

describe("entity ids", () => {
  it("builds and parses stable ids", () => {
    expect(ids.ayah(2, 255)).toBe("ayah:2:255");
    expect(ids.surah(114)).toBe("surah:114");
    expect(ids.reciter("mp3quran", 123)).toBe("reciter:mp3quran-123");
    expect(ids.quranEdition("uthmani", 1)).toBe("quran-edition:uthmani@1");
    expect(parseEntityId("ayah:2:255")).toMatchObject({ ok: true, kind: "ayah", key: "2:255" });
  });

  it("rejects unknown kinds and malformed keys", () => {
    expect(parseEntityId("verse:2:255").ok).toBe(false);
    expect(parseEntityId("surah:115").ok).toBe(false);
    expect(parseEntityId("surah:0").ok).toBe(false);
    expect(parseEntityId("ayah:2").ok).toBe(false);
    expect(parseEntityId("nocolon").ok).toBe(false);
    expect(() => entityId("person", "Not A Slug")).toThrow();
  });

  it("assigns every kind to a module", () => {
    for (const [kind, def] of Object.entries(ENTITY_KINDS)) expect(def.module, kind).toBeTruthy();
  });
});

describe("relationship validation", () => {
  it("covers the 14 predicates of the addendum", () => {
    expect(PREDICATE_IDS.sort()).toEqual(
      [
        "associated_with_event",
        "authored_by",
        "belongs_to",
        "cites",
        "contrasts_with",
        "discusses",
        "explains",
        "has_commentary",
        "has_variant",
        "narrated_by",
        "part_of",
        "references",
        "related_to",
        "translated_from",
      ].sort(),
    );
    for (const p of PREDICATE_IDS) expect(PREDICATES[p].label.ar.length).toBeGreaterThan(0);
  });

  it("accepts a sourced narration edge", () => {
    expect(
      validateRelationship({
        subjectId: "hadith:bukhari/standard/1",
        predicate: "narrated_by",
        objectId: "person:example-narrator",
        basis: "source",
        referenceId: 1,
      }),
    ).toEqual([]);
  });

  it("rejects wrong kinds, missing basis, self loops and stored structural edges", () => {
    expect(
      validateRelationship({
        subjectId: "ayah:1:1",
        predicate: "narrated_by",
        objectId: "person:x",
        basis: "source",
        referenceId: 1,
      }),
    ).toContain('"narrated_by" does not accept subject kind "ayah"');
    expect(
      validateRelationship({
        subjectId: "hadith:a/b/1",
        predicate: "narrated_by",
        objectId: "person:x",
        basis: "editorial",
        reviewId: 3,
      }),
    ).toContain('"narrated_by" requires a source reference');
    expect(
      validateRelationship({
        subjectId: "article:ar/x",
        predicate: "related_to",
        objectId: "article:ar/x",
        basis: "editorial",
        reviewId: 1,
      }),
    ).toContain("an entity cannot be related to itself");
    expect(
      validateRelationship({
        subjectId: "ayah:1:1",
        predicate: "part_of",
        objectId: "surah:1",
        basis: "editorial",
        reviewId: 1,
      }).join(),
    ).toContain("structural");
    expect(
      validateRelationship({
        subjectId: "article:ar/x",
        predicate: "related_to",
        objectId: "topic:fiqh",
        basis: "source",
      }),
    ).toContain('basis "source" needs a reference id');
    expect(
      validateRelationship({
        subjectId: "a:b",
        predicate: "invented",
        objectId: "c:d",
        basis: "source",
        referenceId: 1,
      }),
    ).toEqual(['unknown predicate "invented"']);
  });
});

describe("references", () => {
  it("requires a primary reference to an authoritative source", () => {
    expect(hasAuthoritativePrimary([{ role: "secondary", sourceAuthority: "authoritative" }])).toBe(false);
    expect(hasAuthoritativePrimary([{ role: "primary", sourceAuthority: "non_authoritative" }])).toBe(false);
    expect(
      hasAuthoritativePrimary([
        { role: "primary", sourceAuthority: "authoritative" },
        { role: "editorial_summary", sourceAuthority: "unassessed" },
      ]),
    ).toBe(true);
  });
});

describe("knowledge paths", () => {
  const edges: Edge[] = [
    { subjectId: "ayah:2:255", predicate: "part_of", objectId: "surah:2", basis: "structural" },
    { subjectId: "ayah:2:256", predicate: "part_of", objectId: "surah:2", basis: "structural" },
    {
      subjectId: "recitation:mp3quran-1",
      predicate: "belongs_to",
      objectId: "reciter:mp3quran-1",
      basis: "structural",
    },
  ];
  const provider: EdgeProvider = {
    edgesOf: async (id) => edges.filter((e) => e.subjectId === id || e.objectId === id),
  };

  it("finds the shortest path in either direction", async () => {
    const paths = await findPaths(provider, "ayah:2:255", "ayah:2:256");
    expect(paths[0]?.nodes).toEqual(["ayah:2:255", "surah:2", "ayah:2:256"]);
  });

  it("returns nothing when no path exists within the depth", async () => {
    expect(await findPaths(provider, "ayah:2:255", "reciter:mp3quran-1")).toEqual([]);
  });
});
