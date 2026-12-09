/**
 * Tamper evidence for append-only decision logs (editorial_reviews, audit_events,
 * owner_approvals). Each row stores the hash of the previous row and its own hash
 * over its content, so rewriting or removing any row breaks every later link.
 *
 * The database enforces the linkage (prev_hash must equal the latest row_hash); it
 * cannot compute SHA-256 itself, so `verifyChain` recomputes every hash. Someone with
 * full database access can still rebuild a whole chain: publish the latest hash outside
 * the database (see docs/review) to detect that.
 */
export interface ChainRow {
  id: number;
  prevHash: string | null;
  rowHash: string | null;
  /** The row's content, in a fixed order. */
  content: readonly unknown[];
}

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

export async function chainHash(
  table: string,
  prevHash: string | null,
  content: readonly unknown[],
): Promise<string> {
  const data = new TextEncoder().encode(
    JSON.stringify([table, prevHash ?? "", ...content.map((v) => v ?? null)]),
  );
  return hex(await crypto.subtle.digest("SHA-256", data));
}

export interface ChainVerdict {
  ok: boolean;
  rows: number;
  head: string | null;
  problems: string[];
}

/** Recompute a chain in id order. */
export async function verifyChain(table: string, rows: readonly ChainRow[]): Promise<ChainVerdict> {
  const problems: string[] = [];
  let prev: string | null = null;
  for (const r of [...rows].sort((a, b) => a.id - b.id)) {
    if (r.prevHash !== prev) problems.push(`${table} #${r.id}: prev_hash does not match the previous row`);
    const expected = await chainHash(table, r.prevHash, r.content);
    if (r.rowHash !== expected) problems.push(`${table} #${r.id}: content does not match its hash`);
    prev = r.rowHash;
  }
  return { ok: problems.length === 0, rows: rows.length, head: prev, problems };
}
