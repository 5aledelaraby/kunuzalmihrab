import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_RECITERS_DIR, loadRecitersDataset } from "@mihrab/audio/node";
import { DEFAULT_QURAN_DIR, loadQuranDataset, sha256 } from "@mihrab/quran/node";
import { buildFullSeed, createMigratedDatabase, execStatements } from "../src/node";

/** In-memory database seeded with the full, real Quran and reciter datasets. */
export function seededDatabase(opts: { license?: "pending" | "verified" } = {}) {
  const db = createMigratedDatabase();
  const q = loadQuranDataset();
  const r = loadRecitersDataset();
  execStatements(
    db.raw,
    buildFullSeed({
      quran: { ...q, manifestSha: sha256(readFileSync(join(DEFAULT_QURAN_DIR, "manifest.json"))) },
      reciters: {
        sources: r.manifest.sources,
        manifestSha: sha256(readFileSync(join(DEFAULT_RECITERS_DIR, "manifest.json"))),
        generatedAt: r.manifest.generatedAt,
        reciters: r.reciters,
        riwayat: r.riwayat,
        moshafTypes: r.moshafTypes,
      },
    }),
  );
  if (opts.license) db.raw.exec(`UPDATE sources SET license_status = '${opts.license}'`);
  return { db, quran: q, reciters: r };
}
