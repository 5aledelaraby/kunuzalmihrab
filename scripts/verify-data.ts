/**
 * Mandatory data integrity gate (runs in CI and before seeding a database).
 * Exits non-zero if any Quran or reciter dataset check fails.
 */
import { verifyReciters } from "@mihrab/audio/dataset";
import { loadRecitersDataset } from "@mihrab/audio/node";
import { verifyQuranDataset, verifyTranslation } from "@mihrab/quran";
import { loadQuranDataset } from "@mihrab/quran/node";
import { dataDir, quranDir, recitersDir } from "./data-dir";

const DATA = dataDir();

let failed = 0;
const report = (name: string, issues: { code: string; message: string; ref?: string }[]) => {
  console.log(
    `${issues.length === 0 ? "✓" : "✗"} ${name}${issues.length ? ` — ${issues.length} issue(s)` : ""}`,
  );
  for (const i of issues.slice(0, 20)) console.log(`    [${i.code}] ${i.ref ?? ""} ${i.message}`);
  failed += issues.length;
};

const quran = loadQuranDataset(quranDir(DATA));
console.log(
  `Quran: ${quran.surahs.length} surahs, ${quran.ayahs.length} verses (checksums OK, generated ${quran.manifest.generatedAt})`,
);
report("Quran structure and text", verifyQuranDataset(quran.surahs, quran.ayahs));
for (const t of quran.translations) report(`Translation ${t.id}`, verifyTranslation(t, quran.ayahs));
for (const c of quran.manifest.crossChecks) {
  console.log(
    `  ${{ passed: "✓", failed: "✗", needs_review: "?" }[c.status]} cross-check "${c.name}" vs ${c.against}: ${c.detail}`,
  );
  if (c.status === "failed") failed++;
}
for (const r of quran.manifest.reviewItems) console.log(`  ? review item: ${r.topic} — ${r.note}`);

const rec = loadRecitersDataset(recitersDir(DATA));
const recCount = rec.reciters.reduce((n, r) => n + r.recitations.length, 0);
console.log(`Reciters: ${rec.reciters.length} reciters, ${recCount} recitations (checksums OK)`);
report("Reciter references", verifyReciters(rec.reciters, rec.riwayat));

const pending = [...quran.manifest.sources, ...rec.manifest.sources].filter(
  (s) => s.licenseStatus !== "verified",
);
console.log(
  `Licences: ${pending.length} source(s) not yet verified. Production shows them while the licence gate is off (docs/licence-gate.md):`,
);
for (const s of pending) console.log(`    - ${s.id} (${s.licenseStatus})`);

if (failed > 0) {
  console.error(`\nIntegrity gate FAILED with ${failed} problem(s).`);
  process.exit(1);
}
console.log("\nIntegrity gate passed.");
