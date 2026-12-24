/**
 * Canonical Quran text lock (sacred text integrity layer).
 *
 *   pnpm data:lock --init   create data/quran/canonical.lock.json from the current dataset
 *                           (refuses if a lock exists) and add edition metadata to the manifest
 *   pnpm data:lock          check the dataset against the lock (also part of pnpm data:verify)
 *
 * The lock holds per-edition and per-surah sha256 checksums. Any change to canonical text
 * fails the check; an intentional change must go through the importer as a new edition version.
 */
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  CANONICAL_LOCK_FILE,
  buildEditionLock,
  checkCanonicalLock,
  loadQuranDataset,
  readCanonicalLock,
  sha256,
  type CanonicalLock,
} from "@mihrab/quran/node";
import { dataDir, quranDir } from "./data-dir";

const DATA = dataDir();
const QURAN = quranDir(DATA);
const HISTORY = join(DATA, "import-history.jsonl");

const EDITION_META: Record<string, { script: string; orthography: string }> = {
  uthmani: {
    script: "uthmani",
    orthography:
      "As provided by Quran.com (text_uthmani); the underlying printed mushaf edition is to be confirmed with the provider",
  },
  simple: { script: "imlaei-simple", orthography: "As provided by Quran.com (text_imlaei_simple)" },
  "en-saheeh": {
    script: "latin",
    orthography: "English translation; footnote markers removed (see transforms)",
  },
};

if (process.argv.includes("--init")) {
  const lockPath = join(QURAN, CANONICAL_LOCK_FILE);
  if (existsSync(lockPath)) {
    console.error(
      "A canonical lock already exists. Text changes must go through the importer as a new edition version.",
    );
    process.exit(1);
  }
  // 1. Add edition metadata (version, script, orthography) — the text files are not touched.
  const manifestPath = join(QURAN, "manifest.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
    editions: Record<string, unknown>[];
    approvedBy?: string | null;
  };
  for (const e of manifest.editions) {
    const id = String(e.id);
    e.version ??= 1;
    e.script ??= EDITION_META[id]?.script;
    e.orthography ??= EDITION_META[id]?.orthography;
  }
  manifest.approvedBy ??= null;
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");

  // 2. Verify the dataset (checksums, schema) and build the lock.
  const ds = loadQuranDataset(QURAN);
  const lock: CanonicalLock = {
    lockVersion: 1,
    note: "Canonical Quran text checksums. Do not edit by hand; changes require a new edition version via the importer.",
    editions: Object.fromEntries(
      ds.manifest.editions.map((e) => [e.id, buildEditionLock(ds, e.id, e.version)]),
    ),
  };
  writeFileSync(lockPath, JSON.stringify(lock, null, 2) + "\n");
  appendFileSync(
    HISTORY,
    JSON.stringify({
      at: new Date().toISOString(),
      dataset: "quran",
      action: "canonical-lock-init",
      actor: { type: "ai_assistant", id: "claude" },
      textChanged: false,
      editions: Object.fromEntries(
        Object.entries(lock.editions).map(([k, v]) => [k, { version: v.version, sha256: v.sha256 }]),
      ),
      lockSha256: sha256(readFileSync(lockPath)),
      note: "Edition metadata added; text files unchanged (dataset checksums verified). Datasets were applied before the approval gate existed; owner approval pending.",
    }) + "\n",
  );
  console.log(`Lock written for ${Object.keys(lock.editions).length} editions.`);
} else {
  const lock = readCanonicalLock(QURAN);
  if (!lock) {
    console.error("No canonical lock found. Run pnpm data:lock --init once.");
    process.exit(1);
  }
  const issues = checkCanonicalLock(loadQuranDataset(QURAN), lock);
  for (const i of issues) console.error(`✗ [${i.code}] ${i.message}`);
  if (issues.length) process.exit(1);
  console.log(`✓ canonical text matches the lock (${Object.keys(lock.editions).join(", ")})`);
}
