import {
  PREDICATES,
  findPaths,
  parseEntityId,
  validateRelationship,
  type Edge,
  type EdgeProvider,
  type KnowledgePath,
  type Predicate,
  type ProposedRelationship,
} from "@mihrab/knowledge-core";
import { ContentUnavailableError, NotFoundError, type SqlDatabase } from "./sql";

/**
 * Ids among `ids` whose data comes from a source without a verified licence. Review
 * 2026-12: the knowledge and suggestion endpoints used to return such names and labels
 * in production while the directory endpoints refused them (451).
 */
export async function hiddenByLicence(db: SqlDatabase, ids: readonly string[]): Promise<Set<string>> {
  const hidden = new Set<string>();
  const unique = [...new Set(ids)];
  const byKind = new Map<string, string[]>();
  for (const id of unique) {
    const p = parseEntityId(id);
    if (p.ok) byKind.set(p.kind, [...(byKind.get(p.kind) ?? []), p.key]);
  }
  const run = async (
    sql: string,
    binds: (string | number)[],
    idOf: (r: Record<string, unknown>) => string,
  ) => {
    const { results } = await db
      .prepare(sql)
      .bind(...binds)
      .all<Record<string, unknown>>();
    for (const r of results) hidden.add(idOf(r));
  };
  const chunks = <T>(xs: T[], n = 90) =>
    Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
  const unverified = "JOIN sources s ON s.id = x.source_id AND s.license_status <> 'verified'";
  // Explicit references (any kind).
  for (const c of chunks(unique))
    await run(
      `SELECT DISTINCT r.entity_id AS id FROM entity_references r JOIN sources s ON s.id = r.source_id
        WHERE s.license_status <> 'verified' AND r.entity_id IN (${c.map(() => "?").join(",")})`,
      c,
      (r) => String(r.id),
    );
  // The source of the domain record behind each entity.
  for (const c of chunks(byKind.get("ayah") ?? [], 45))
    await run(
      `SELECT x.surah, x.ayah FROM ayahs x ${unverified} WHERE ${c.map(() => "(x.surah = ? AND x.ayah = ?)").join(" OR ")}`,
      c.flatMap((k) => k.split(":").map(Number)),
      (r) => `ayah:${r.surah}:${r.ayah}`,
    );
  const simple: [kind: string, table: string, key: (k: string) => number, id: (n: unknown) => string][] = [
    ["surah", "surahs", Number, (n) => `surah:${n}`],
    ["reciter", "reciters", (k) => Number(k.split("-").pop()), (n) => `reciter:mp3quran-${n}`],
    ["recitation", "recitations", (k) => Number(k.split("-").pop()), (n) => `recitation:mp3quran-${n}`],
    ["riwayah", "riwayat", (k) => Number(k.split("-").pop()), (n) => `riwayah:mp3quran-${n}`],
  ];
  for (const [kind, table, key, id] of simple) {
    const col = table === "surahs" ? "number" : "id";
    for (const c of chunks(byKind.get(kind) ?? []))
      await run(
        `SELECT x.${col} AS n FROM ${table} x ${unverified} WHERE x.${col} IN (${c.map(() => "?").join(",")})`,
        c.map(key),
        (r) => id(r.n),
      );
  }
  return hidden;
}

export interface EntityView {
  id: string;
  kind: string;
  module: string;
  labelAr: string | null;
  labelEn: string | null;
  status: string;
  supersededBy: string | null;
  references: {
    id: number;
    claim: string | null;
    sourceId: string;
    sourceTitle: string;
    role: string;
    authority: string;
    licenseStatus: string;
    locator: Record<string, string>;
  }[];
}

export interface RelationView extends Edge {
  direction: "out" | "in";
  other: { id: string; labelAr: string | null; labelEn: string | null };
  label: string;
  /** Why the edge exists: a reference, a review, or the structure of a dataset. */
  basisDetail: string;
}

/**
 * Knowledge core repository: entity identity, references and relationships.
 * Stored relationships come from `relationships`; structural ones (verse ⊂ surah,
 * recitation → reciter/riwayah) are derived from domain tables, never duplicated.
 */
export class KnowledgeRepository implements EdgeProvider {
  /** Secure by default: entities from sources without a verified licence are withheld. */
  constructor(
    private readonly db: SqlDatabase,
    private readonly opts: { allowUnverified?: boolean } = {},
  ) {}

  private async hidden(ids: readonly string[]): Promise<Set<string>> {
    return this.opts.allowUnverified ? new Set() : hiddenByLicence(this.db, ids);
  }

  async getEntity(id: string): Promise<EntityView> {
    if (!parseEntityId(id).ok) throw new NotFoundError(`"${id}" is not a valid entity id`);
    if ((await this.hidden([id])).has(id))
      throw new ContentUnavailableError(
        `entity ${id} comes from a source whose licence is not verified`,
        "license_unverified",
      );
    const e = await this.db
      .prepare(
        `SELECT e.id, e.kind, k.module, e.label_ar AS labelAr, e.label_en AS labelEn, e.status, e.superseded_by AS supersededBy
         FROM entities e JOIN entity_kinds k ON k.id = e.kind WHERE e.id = ?`,
      )
      .bind(id)
      .first<Omit<EntityView, "references">>();
    if (!e) throw new NotFoundError(`entity ${id} not found`);
    const { results } = await this.db
      .prepare(
        `SELECT r.id, r.claim, r.source_id AS sourceId, s.title AS sourceTitle, r.role, s.authority, s.license_status AS licenseStatus,
                r.volume, r.page, r.chapter, r.section, r.hadith_number AS hadithNumber, r.verse_ref AS verseRef, r.url
         FROM entity_references r JOIN sources s ON s.id = r.source_id WHERE r.entity_id = ? ORDER BY r.role, r.id`,
      )
      .bind(id)
      .all<Record<string, string | number | null>>();
    const references = results.map((r) => ({
      id: Number(r.id),
      claim: (r.claim as string | null) ?? null,
      sourceId: String(r.sourceId),
      sourceTitle: String(r.sourceTitle),
      role: String(r.role),
      authority: String(r.authority),
      licenseStatus: String(r.licenseStatus),
      locator: Object.fromEntries(
        ["volume", "page", "chapter", "section", "hadithNumber", "verseRef", "url"]
          .filter((k) => r[k] !== null && r[k] !== undefined)
          .map((k) => [k, String(r[k])]),
      ),
    }));
    return { ...e, references };
  }

  /** Structural edges derived from domain data (Addendum V2 §7: no invented links). */
  private async structuralEdges(id: string): Promise<Edge[]> {
    const p = parseEntityId(id);
    if (!p.ok) return [];
    if (p.kind === "ayah") {
      const surah = p.key.split(":")[0];
      return [{ subjectId: id, predicate: "part_of", objectId: `surah:${surah}`, basis: "structural" }];
    }
    if (p.kind === "surah") {
      const { results } = await this.db
        .prepare("SELECT surah, ayah FROM ayahs WHERE surah = ? ORDER BY ayah")
        .bind(Number(p.key))
        .all<{ surah: number; ayah: number }>();
      return results.map((a) => ({
        subjectId: `ayah:${a.surah}:${a.ayah}`,
        predicate: "part_of" as Predicate,
        objectId: id,
        basis: "structural" as const,
      }));
    }
    const providerId = (key: string) => Number(key.split("-").pop());
    if (p.kind === "recitation") {
      const r = await this.db
        .prepare("SELECT reciter_id AS reciterId, riwayah_id AS riwayahId FROM recitations WHERE id = ?")
        .bind(providerId(p.key))
        .first<{ reciterId: number; riwayahId: number }>();
      return r
        ? [
            {
              subjectId: id,
              predicate: "belongs_to",
              objectId: `reciter:mp3quran-${r.reciterId}`,
              basis: "structural",
            },
            {
              subjectId: id,
              predicate: "belongs_to",
              objectId: `riwayah:mp3quran-${r.riwayahId}`,
              basis: "structural",
            },
          ]
        : [];
    }
    if (p.kind === "reciter" || p.kind === "riwayah") {
      const col = p.kind === "reciter" ? "reciter_id" : "riwayah_id";
      const { results } = await this.db
        .prepare(`SELECT id FROM recitations WHERE ${col} = ? ORDER BY id`)
        .bind(providerId(p.key))
        .all<{ id: number }>();
      return results.map((r) => ({
        subjectId: `recitation:mp3quran-${r.id}`,
        predicate: "belongs_to" as Predicate,
        objectId: id,
        basis: "structural" as const,
      }));
    }
    return [];
  }

  private async storedEdges(
    id: string,
  ): Promise<(Edge & { referenceId: number | null; reviewId: number | null })[]> {
    const { results } = await this.db
      .prepare(
        `SELECT subject_id AS subjectId, predicate, object_id AS objectId, basis, reference_id AS referenceId, review_id AS reviewId
         FROM relationships WHERE (subject_id = ? OR object_id = ?) AND status <> 'archived' ORDER BY id`,
      )
      .bind(id, id)
      .all<Edge & { referenceId: number | null; reviewId: number | null }>();
    return results;
  }

  async edgesOf(id: string): Promise<Edge[]> {
    return [...(await this.storedEdges(id)), ...(await this.structuralEdges(id))];
  }

  async relations(
    id: string,
    opts: { predicate?: Predicate; direction?: "out" | "in" | "both"; limit: number; offset: number },
  ): Promise<{ total: number; items: RelationView[] }> {
    await this.getEntity(id);
    const stored = await this.storedEdges(id);
    const candidates = [
      ...stored.map((e) => ({
        ...e,
        basisDetail: e.basis === "source" ? `reference #${e.referenceId}` : `editorial review #${e.reviewId}`,
      })),
      ...(await this.structuralEdges(id)).map((e) => ({
        ...e,
        basisDetail: "derived from dataset structure",
      })),
    ]
      .map((e) => ({ ...e, direction: (e.subjectId === id ? "out" : "in") as "out" | "in" }))
      .filter(
        (e) =>
          (!opts.predicate || e.predicate === opts.predicate) &&
          (!opts.direction || opts.direction === "both" || e.direction === opts.direction),
      );
    const hidden = await this.hidden(
      candidates.map((e) => (e.direction === "out" ? e.objectId : e.subjectId)),
    );
    const all = candidates.filter((e) => !hidden.has(e.direction === "out" ? e.objectId : e.subjectId));
    const page = all.slice(opts.offset, opts.offset + opts.limit);
    const otherIds = [...new Set(page.map((e) => (e.direction === "out" ? e.objectId : e.subjectId)))];
    const labels = new Map<string, { labelAr: string | null; labelEn: string | null }>();
    for (let i = 0; i < otherIds.length; i += 90) {
      const chunk = otherIds.slice(i, i + 90);
      const { results } = await this.db
        .prepare(
          `SELECT id, label_ar AS labelAr, label_en AS labelEn FROM entities WHERE id IN (${chunk.map(() => "?").join(",")})`,
        )
        .bind(...chunk)
        .all<{ id: string; labelAr: string | null; labelEn: string | null }>();
      for (const r of results) labels.set(r.id, r);
    }
    return {
      total: all.length,
      items: page.map(({ subjectId, predicate, objectId, basis, direction, basisDetail }) => {
        const otherId = direction === "out" ? objectId : subjectId;
        const def = PREDICATES[predicate];
        return {
          subjectId,
          predicate,
          objectId,
          basis,
          direction,
          basisDetail,
          label: direction === "out" ? def.label.en : def.inverse.en,
          other: {
            id: otherId,
            labelAr: labels.get(otherId)?.labelAr ?? null,
            labelEn: labels.get(otherId)?.labelEn ?? null,
          },
        };
      }),
    };
  }

  async paths(from: string, to: string, maxDepth = 3): Promise<KnowledgePath[]> {
    await this.getEntity(from);
    await this.getEntity(to);
    const paths = await findPaths(this, from, to, { maxDepth });
    const hidden = await this.hidden(paths.flatMap((p) => p.nodes));
    return paths.filter((p) => !p.nodes.some((n) => hidden.has(n)));
  }

  /** Store a relationship after validating predicate, kinds, basis and targets. */
  async addRelationship(r: ProposedRelationship & { note?: string }): Promise<number> {
    const errors = validateRelationship(r);
    if (errors.length) throw new Error(`invalid relationship: ${errors.join("; ")}`);
    await this.getEntity(r.subjectId);
    await this.getEntity(r.objectId);
    const res = await this.db
      .prepare(
        `INSERT INTO relationships (subject_id, predicate, object_id, basis, reference_id, review_id, note) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id`,
      )
      .bind(
        r.subjectId,
        r.predicate,
        r.objectId,
        r.basis,
        r.referenceId ?? null,
        r.reviewId ?? null,
        r.note ?? null,
      )
      .first<{ id: number }>();
    if (!res) throw new Error("relationship insert returned no id");
    return res.id;
  }
}

/** Undo everything an import run wrote to the knowledge core (reverse dependency order). */
export async function rollbackImportRun(db: SqlDatabase, runId: number): Promise<void> {
  await db.batch([
    db.prepare("DELETE FROM relationships WHERE import_run_id = ?").bind(runId),
    db.prepare("DELETE FROM entity_references WHERE import_run_id = ?").bind(runId),
    db
      .prepare(
        "DELETE FROM entities WHERE import_run_id = ? AND id NOT IN (SELECT entity_id FROM content_items)",
      )
      .bind(runId),
    db.prepare("UPDATE import_runs SET status = 'rolled_back' WHERE id = ?").bind(runId),
  ]);
}
