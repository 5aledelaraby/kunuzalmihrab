/**
 * Verify a database file against the canonical lock: protection triggers installed,
 * every active edition's text recomputed and compared, and decision chains intact.
 *
 *   pnpm db:verify                       → the local D1 state of apps/api (wrangler dev / db:local:reset)
 *   pnpm db:verify -- path/to/file.sqlite → any SQLite file (a restored copy, a backup)
 *   pnpm db:verify -- --anchors anchors.jsonl [file] → also check externally kept chain anchors
 *   pnpm db:verify -- --anchor [file]      → print today's chain anchors (one JSON line per table)
 *                                            to store OUTSIDE the database (see docs/review)
 *
 * Exit code 1 on any critical issue. Read-only: the file is opened read-only.
 */
import { readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { chainAnchors, checkAnchors, verifyChains, type ChainAnchor } from "@mihrab/database";
import { nodeSqlite, verifyDatabaseIntegrity } from "@mihrab/database/node";
import { readCanonicalLock } from "@mihrab/quran/node";

function localD1File(): string {
  const dir = resolve(import.meta.dirname, "../apps/api/.wrangler/state/v3/d1/miniflare-D1DatabaseObject");
  const files = readdirSync(dir)
    .filter((f) => f.endsWith(".sqlite"))
    .map((f) => join(dir, f))
    .sort((a, b) => statSync(b).size - statSync(a).size);
  if (!files[0])
    throw new Error(`no local D1 database in ${dir}; run pnpm --filter @mihrab/api db:local:reset`);
  return files[0];
}

const args = process.argv.slice(2).filter((a) => a !== "--");
const anchorsAt = args.indexOf("--anchors");
const anchorsFile = anchorsAt >= 0 ? args.splice(anchorsAt, 2)[1] : undefined;
const printAnchors = args.includes("--anchor");
const file = args.find((a) => !a.startsWith("--")) ?? localD1File();
const raw = new DatabaseSync(file, { readOnly: true });
if (printAnchors) {
  for (const a of await chainAnchors(nodeSqlite(raw))) console.log(JSON.stringify(a));
  process.exit(0);
}
const integrity = verifyDatabaseIntegrity(raw, readCanonicalLock());
const chains = await verifyChains(nodeSqlite(raw));
console.log(`database: ${file}`);
for (const e of integrity.editions)
  console.log(
    `  edition ${e.id} v${e.version}: ${e.texts} texts, recomputed ${e.computed.slice(0, 12)}… ${e.computed === e.recorded ? "= recorded" : "≠ RECORDED"} ${e.computed === e.locked ? "= lock" : "≠ LOCK"}`,
  );
for (const [t, v] of Object.entries(chains))
  console.log(
    `  chain ${t}: ${v.rows} rows, ${v.ok ? "intact" : "BROKEN"}${v.head ? `, head ${v.head.slice(0, 12)}…` : ""}`,
  );
for (const i of integrity.issues) console.log(`  ${i.severity.toUpperCase()} ${i.code}: ${i.message}`);
for (const v of Object.values(chains)) for (const p of v.problems) console.log(`  CRITICAL chain: ${p}`);
const anchorProblems = anchorsFile
  ? await checkAnchors(
      nodeSqlite(raw),
      readFileSync(anchorsFile, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l) as ChainAnchor),
    )
  : [];
if (anchorsFile)
  console.log(`  anchors: ${anchorProblems.length === 0 ? "all match" : "MISMATCH"} (${anchorsFile})`);
for (const p of anchorProblems) console.log(`  CRITICAL anchor: ${p}`);
const ok = integrity.ok && Object.values(chains).every((v) => v.ok) && anchorProblems.length === 0;
console.log(ok ? "RESULT: verified" : "RESULT: FAILED");
process.exit(ok ? 0 : 1);
