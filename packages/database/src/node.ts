/**
 * Node-only helpers: run migrations and seeds against node:sqlite for tests and
 * tooling, using the same SQL that runs on Cloudflare D1.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { quranSeed, recitersSeed, registrySeed, type QuranSeedInput, type RecitersSeedInput } from "./seed";
import type { SqlDatabase, SqlStatement } from "./sql";

export * from "./seed";
export * from "./integrity";

export const MIGRATIONS_DIR = resolve(fileURLToPath(new URL(".", import.meta.url)), "../migrations");

export function migrationFiles(dir = MIGRATIONS_DIR): { name: string; sql: string }[] {
  return readdirSync(dir)
    .filter((f) => /^\d{4}_.+\.sql$/.test(f))
    .sort()
    .map((name) => ({ name, sql: readFileSync(join(dir, name), "utf8") }));
}

const toInput = (v: unknown): SQLInputValue => {
  if (v === undefined || v === null) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (typeof v === "number" || typeof v === "string" || typeof v === "bigint") return v;
  throw new TypeError(`Unsupported bind value: ${typeof v}`);
};

/** Wrap node:sqlite in the D1-compatible SqlDatabase interface. */
export function nodeSqlite(db: DatabaseSync): SqlDatabase & { raw: DatabaseSync } {
  const make = (sql: string, params: unknown[] = []): SqlStatement & { exec(): unknown } => ({
    bind: (...values: unknown[]) => make(sql, values),
    all: async <T>() => ({ results: db.prepare(sql).all(...params.map(toInput)) as T[] }),
    first: async <T>() => (db.prepare(sql).get(...params.map(toInput)) as T | undefined) ?? null,
    run: async () => db.prepare(sql).run(...params.map(toInput)),
    exec: () => db.prepare(sql).run(...params.map(toInput)),
  });
  return {
    raw: db,
    prepare: (sql) => make(sql),
    batch: async (stmts) => {
      db.exec("BEGIN");
      try {
        const out = stmts.map((s) => (s as ReturnType<typeof make>).exec());
        db.exec("COMMIT");
        return out;
      } catch (err) {
        db.exec("ROLLBACK");
        throw err;
      }
    },
  };
}

/** Fresh in-memory database with all migrations applied (foreign keys enforced, like D1). */
export function createMigratedDatabase(): SqlDatabase & { raw: DatabaseSync } {
  const db = new DatabaseSync(":memory:", { enableForeignKeyConstraints: true });
  // Each migration is atomic, as with `wrangler d1 migrations apply`.
  for (const m of migrationFiles()) {
    db.exec("BEGIN");
    try {
      db.exec(m.sql);
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw new Error(`migration ${m.name} failed: ${(err as Error).message}`, { cause: err });
    }
  }
  return nodeSqlite(db);
}

/**
 * Remove SQL line comments ("--" to the end of the line), keeping those for which keep()
 * is true. Scans each line once, so its cost stays linear however many "--" a line holds.
 */
function stripLineComments(sql: string, keep: (comment: string) => boolean = () => false): string {
  return sql
    .split("\n")
    .map((line) => {
      const at = line.indexOf("--");
      return at < 0 || keep(line.slice(at)) ? line : line.slice(0, at);
    })
    .join("\n");
}

/**
 * Migration safety control: a migration containing destructive statements must declare
 * "-- mihrab:destructive guarded" and guard every DROP with an emptiness check.
 */
export function migrationSafetyIssues(files = migrationFiles()): string[] {
  const issues: string[] = [];
  for (const f of files) {
    const sql = stripLineComments(f.sql, (c) => c.startsWith("-- mihrab:"));
    const destructive = /\b(DROP\s+TABLE|DROP\s+COLUMN|DELETE\s+FROM|ALTER\s+TABLE\s+\w+\s+RENAME)\b/i.test(
      sql.replace(/DROP TABLE _migration_guard/g, ""),
    );
    if (!destructive) continue;
    if (!/^-- mihrab:destructive guarded/m.test(f.sql))
      issues.push(`${f.name}: destructive statements without "-- mihrab:destructive guarded"`);
    const drops = [...sql.matchAll(/DROP TABLE (\w+)/g)]
      .map((m) => m[1])
      .filter((t) => t !== "_migration_guard");
    for (const t of drops) {
      const guardBefore = sql.slice(0, sql.indexOf(`DROP TABLE ${t}`));
      if (!new RegExp(`_migration_guard[\\s\\S]*COUNT\\(\\*\\) FROM ${t}\\b`).test(guardBefore))
        issues.push(`${f.name}: DROP TABLE ${t} is not guarded by an emptiness check`);
    }
    if (/DELETE\s+FROM/i.test(sql))
      issues.push(`${f.name}: DELETE in a migration is not allowed; use a data migration with review`);
  }
  for (const f of files) issues.push(...protectionIssues(f));
  return issues;
}

/**
 * Remove every "CREATE TRIGGER … END;" block. Searches resume where the last block ended
 * and stop at the first trigger with no END after it, so the cost stays linear.
 */
function stripTriggerBlocks(sql: string): string {
  const start = /CREATE\s+TRIGGER/gi;
  const end = /\bEND\s*;/gi;
  let out = "";
  let from = 0;
  for (;;) {
    start.lastIndex = from;
    const s = start.exec(sql);
    if (!s) break;
    end.lastIndex = s.index + s[0].length;
    const e = end.exec(sql);
    if (!e) break;
    out += sql.slice(from, s.index);
    from = e.index + e[0].length;
  }
  return out + sql.slice(from);
}

/** Tables whose rows are protected by triggers; migrations must never write to them. */
export const PROTECTED_TABLES = [
  "ayah_texts",
  "quran_editions",
  "ayahs",
  "surahs",
  "editorial_reviews",
  "audit_events",
  "owner_approvals",
  "reviewer_credentials",
] as const;

/**
 * Review 2026-12: the guarded-destructive control did not look at triggers. A migration
 * that drops a protection trigger, or writes directly to protected rows, would have
 * passed. Both are now flagged; a trigger may only be dropped to re-create it in the
 * same file.
 */
function protectionIssues(f: { name: string; sql: string }): string[] {
  const issues: string[] = [];
  const sql = stripLineComments(f.sql);
  for (const m of sql.matchAll(/DROP\s+TRIGGER\s+(?:IF\s+EXISTS\s+)?(\w+)/gi)) {
    const name = m[1]!;
    if (!new RegExp(`CREATE\\s+TRIGGER\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?${name}\\b`, "i").test(sql))
      issues.push(`${f.name}: DROP TRIGGER ${name} without re-creating it in the same migration`);
  }
  const body = stripTriggerBlocks(sql);
  for (const t of PROTECTED_TABLES)
    if (
      new RegExp(
        `\\b(INSERT\\s+(?:OR\\s+\\w+\\s+)?INTO|REPLACE\\s+INTO|UPDATE(?:\\s+OR\\s+\\w+)?|DELETE\\s+FROM)\\s+${t}\\b`,
        "i",
      ).test(body)
    )
      issues.push(
        `${f.name}: writes to protected table ${t}; protected rows change only through the import pipeline`,
      );
  if (
    /PRAGMA\s+(writable_schema|foreign_keys\s*=\s*(0|off|false)|ignore_check_constraints|recursive_triggers)/i.test(
      sql,
    )
  )
    issues.push(`${f.name}: PRAGMA that weakens integrity is not allowed in a migration`);
  return issues;
}

/** Every seed statement in dependency order: registry, Quran, reciters. */
export function buildFullSeed(input: { quran: QuranSeedInput; reciters: RecitersSeedInput }): string[] {
  return [...registrySeed(), ...quranSeed(input.quran), ...recitersSeed(input.reciters)];
}

export function execStatements(db: DatabaseSync, stmts: string[]): void {
  db.exec("BEGIN");
  try {
    for (const s of stmts) db.exec(s);
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
