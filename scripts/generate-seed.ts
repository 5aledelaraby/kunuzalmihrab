/**
 * Generates D1 seed files from the verified datasets in data/.
 * Runs the integrity gate first; refuses to generate from a dataset that fails it.
 *
 *   pnpm db:seed:generate   → packages/database/seed/NNNN_*.sql
 */
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { verifyReciters } from "@mihrab/audio/dataset";
import { DEFAULT_RECITERS_DIR, loadRecitersDataset } from "@mihrab/audio/node";
import { buildFullSeed, chunkStatements } from "@mihrab/database/node";
import { verifyQuranDataset, verifyTranslation } from "@mihrab/quran";
import { DEFAULT_QURAN_DIR, loadQuranDataset, sha256 } from "@mihrab/quran/node";

const OUT = resolve(import.meta.dirname, "../packages/database/seed");

const quran = loadQuranDataset();
const reciters = loadRecitersDataset();
const issues = [
  ...verifyQuranDataset(quran.surahs, quran.ayahs),
  ...quran.translations.flatMap((t) => verifyTranslation(t, quran.ayahs)),
  ...verifyReciters(reciters.reciters, reciters.riwayat),
];
if (issues.length > 0) {
  console.error(`Refusing to generate seeds: ${issues.length} integrity issue(s). Run pnpm data:verify.`);
  process.exit(1);
}

// Same builder the tests and the quality report use: registry → Quran → reciters.
const statements = buildFullSeed({
  quran: { ...quran, manifestSha: sha256(readFileSync(join(DEFAULT_QURAN_DIR, "manifest.json"))) },
  reciters: {
    sources: reciters.manifest.sources,
    manifestSha: sha256(readFileSync(join(DEFAULT_RECITERS_DIR, "manifest.json"))),
    generatedAt: reciters.manifest.generatedAt,
    reciters: reciters.reciters,
    riwayat: reciters.riwayat,
    moshafTypes: reciters.moshafTypes,
    approvedBy: (reciters.manifest as { approvedBy?: string | null }).approvedBy ?? null,
  },
});

mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) if (f.endsWith(".sql")) rmSync(join(OUT, f));
const files = chunkStatements(statements);
files.forEach((body, i) => writeFileSync(join(OUT, `${String(i + 1).padStart(4, "0")}_seed.sql`), body));
console.log(`Wrote ${files.length} seed file(s) with ${statements.length} statements to ${OUT}`);
