import { chainHash, verifyChain, type ChainVerdict } from "@mihrab/editorial";
import type { SqlDatabase, SqlStatement } from "./sql";

/** Hash-chained tables and the columns covered by each row's hash, in order. */
export const CHAINED_TABLES = {
  editorial_reviews: [
    "content_item_id",
    "version",
    "actor_id",
    "actor_type",
    "actor_role",
    "decision",
    "from_status",
    "to_status",
    "comment",
    "track",
    "credential_id",
    "created_at",
  ],
  audit_events: ["occurred_at", "actor_id", "action", "entity_type", "entity_id", "request_id", "detail"],
  owner_approvals: ["owner_id", "subject_type", "subject_ref", "decision", "statement", "created_at"],
} as const;
export type ChainedTable = keyof typeof CHAINED_TABLES;
type Row<T extends ChainedTable> = Record<(typeof CHAINED_TABLES)[T][number], unknown>;

const now = () => new Date().toISOString();

/**
 * Build chained INSERTs for one batch. Rows for the same table are linked in order,
 * starting from that table's current head. The database rejects the batch if another
 * writer moved the head in between (prev_hash must equal the latest row_hash).
 */
export async function chainedInserts(
  db: SqlDatabase,
  rows: { table: ChainedTable; row: Partial<Row<ChainedTable>> }[],
): Promise<SqlStatement[]> {
  const heads = new Map<ChainedTable, string | null>();
  const out: SqlStatement[] = [];
  for (const { table, row } of rows) {
    if (!heads.has(table)) {
      const h = await db
        .prepare(`SELECT row_hash AS h FROM ${table} ORDER BY id DESC LIMIT 1`)
        .first<{ h: string | null }>();
      heads.set(table, h?.h ?? null);
    }
    const cols = CHAINED_TABLES[table];
    const full: Record<string, unknown> = { ...row };
    if (cols.includes("created_at" as never) && full.created_at == null) full.created_at = now();
    if (cols.includes("occurred_at" as never) && full.occurred_at == null) full.occurred_at = now();
    const values = cols.map((c) => full[c] ?? null);
    const prev = heads.get(table) ?? null;
    const hash = await chainHash(table, prev, values);
    heads.set(table, hash);
    out.push(
      db
        .prepare(
          `INSERT INTO ${table} (${cols.join(", ")}, prev_hash, row_hash) VALUES (${cols.map(() => "?").join(", ")}, ?, ?)`,
        )
        .bind(...values, prev, hash),
    );
  }
  return out;
}

/** Recompute every chain; any edited, removed or inserted row shows up as a broken link. */
export async function verifyChains(db: SqlDatabase): Promise<Record<ChainedTable, ChainVerdict>> {
  const result = {} as Record<ChainedTable, ChainVerdict>;
  for (const table of Object.keys(CHAINED_TABLES) as ChainedTable[]) {
    const cols = CHAINED_TABLES[table];
    const { results } = await db
      .prepare(`SELECT id, prev_hash, row_hash, ${cols.join(", ")} FROM ${table} ORDER BY id`)
      .all<Record<string, unknown>>();
    result[table] = await verifyChain(
      table,
      results.map((r) => ({
        id: Number(r.id),
        prevHash: (r.prev_hash as string | null) ?? null,
        rowHash: (r.row_hash as string | null) ?? null,
        content: cols.map((c) => r[c] ?? null),
      })),
    );
  }
  return result;
}

/**
 * External anchors (review 2026-12). A chain proves nothing against someone who can rewrite
 * the whole table and recompute every hash. Recording the head hash OUTSIDE the database at
 * regular times closes that gap: an anchored head must still be the hash of the same row later.
 */
export interface ChainAnchor {
  at: string;
  table: ChainedTable;
  rows: number;
  head: string | null;
}

export async function chainAnchors(db: SqlDatabase): Promise<ChainAnchor[]> {
  const at = new Date().toISOString();
  const out: ChainAnchor[] = [];
  for (const table of Object.keys(CHAINED_TABLES) as ChainedTable[]) {
    const r = await db
      .prepare(
        `SELECT COUNT(*) AS n, (SELECT row_hash FROM ${table} ORDER BY id DESC LIMIT 1) AS h FROM ${table}`,
      )
      .first<{ n: number; h: string | null }>();
    out.push({ at, table, rows: r?.n ?? 0, head: r?.h ?? null });
  }
  return out;
}

/** Problems for anchors that no longer match: history before that point was rewritten. */
export async function checkAnchors(db: SqlDatabase, anchors: readonly ChainAnchor[]): Promise<string[]> {
  const problems: string[] = [];
  for (const a of anchors) {
    if (a.rows === 0) continue;
    const r = await db
      .prepare(`SELECT row_hash AS h FROM ${a.table} ORDER BY id LIMIT 1 OFFSET ?`)
      .bind(a.rows - 1)
      .first<{ h: string | null }>();
    if (!r) problems.push(`${a.table}: anchored at ${a.at} with ${a.rows} rows, but the table now has fewer`);
    else if (r.h !== a.head)
      problems.push(
        `${a.table}: row ${a.rows} no longer has the hash anchored at ${a.at} — history was rewritten`,
      );
  }
  return problems;
}
