/**
 * Entity completeness and documentation report (review, 2026-12).
 * Builds the database exactly as D1 is seeded, then classifies every entity:
 *
 *  - complete      : linked domain record exists, Arabic and English labels present,
 *                    a source is recorded, and kind-specific content is present
 *                    (e.g. a verse has its Uthmani, simple and translation texts).
 *  - documented    : complete AND its source licence is verified AND the source is
 *                    assessed "authoritative" AND (for religious content) a scholarly
 *                    review is recorded. Automated checks never make an entity documented.
 *  - incomplete    : anything missing; the reasons are counted.
 *
 *   pnpm review:entities   → reports/review/entities.{json,md}
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { DEFAULT_RECITERS_DIR, loadRecitersDataset } from "@mihrab/audio/node";
import { buildFullSeed, createMigratedDatabase, execStatements } from "@mihrab/database/node";
import { DEFAULT_QURAN_DIR, loadQuranDataset, sha256 } from "@mihrab/quran/node";

const quran = loadQuranDataset();
const rec = loadRecitersDataset();
const db = createMigratedDatabase();
execStatements(
  db.raw,
  buildFullSeed({
    quran: { ...quran, manifestSha: sha256(readFileSync(join(DEFAULT_QURAN_DIR, "manifest.json"))) },
    reciters: {
      sources: rec.manifest.sources,
      manifestSha: sha256(readFileSync(join(DEFAULT_RECITERS_DIR, "manifest.json"))),
      generatedAt: rec.manifest.generatedAt,
      reciters: rec.reciters,
      riwayat: rec.riwayat,
      moshafTypes: rec.moshafTypes,
    },
  }),
);
const all = <T>(sql: string) => db.raw.prepare(sql).all() as T[];

interface Row {
  id: string;
  labelAr: string | null;
  labelEn: string | null;
  linked: number;
  sourceId: string | null;
  license: string | null;
  authority: string | null;
  contentOk: number;
  coverage?: number;
}

/** One query per kind: entity + its domain record + its source. */
const QUERIES: Record<string, { religious: boolean; sql: string; contentRule: string }> = {
  ayah: {
    religious: true,
    contentRule: "Uthmani, simple and English texts all present; edition active",
    sql: `SELECT e.id, e.label_ar AS labelAr, e.label_en AS labelEn, a.id IS NOT NULL AS linked, a.source_id AS sourceId,
            s.license_status AS license, s.authority,
            (SELECT COUNT(*) FROM ayah_texts t JOIN quran_editions q ON q.id = t.edition_id AND q.status = 'active' WHERE t.ayah_id = a.id) = 3 AS contentOk
          FROM entities e LEFT JOIN ayahs a ON e.id = 'ayah:' || a.surah || ':' || a.ayah LEFT JOIN sources s ON s.id = a.source_id
          WHERE e.kind = 'ayah'`,
  },
  surah: {
    religious: true,
    contentRule: "verse count matches its verses; page range present",
    sql: `SELECT e.id, e.label_ar AS labelAr, e.label_en AS labelEn, x.number IS NOT NULL AS linked, x.source_id AS sourceId,
            s.license_status AS license, s.authority,
            (SELECT COUNT(*) FROM ayahs a WHERE a.surah = x.number) = x.verses_count AND x.page_start > 0 AS contentOk
          FROM entities e LEFT JOIN surahs x ON e.id = 'surah:' || x.number LEFT JOIN sources s ON s.id = x.source_id
          WHERE e.kind = 'surah'`,
  },
  "quran-edition": {
    religious: true,
    contentRule: "edition active with a 64-character text checksum and 6,236 texts",
    sql: `SELECT e.id, e.label_ar AS labelAr, e.label_en AS labelEn, q.id IS NOT NULL AS linked, q.source_id AS sourceId,
            s.license_status AS license, s.authority,
            q.status = 'active' AND length(q.text_checksum) = 64 AND (SELECT COUNT(*) FROM ayah_texts t WHERE t.edition_id = q.id) = 6236 AS contentOk
          FROM entities e LEFT JOIN quran_editions q ON e.id = 'quran-edition:' || q.id || '@' || q.version LEFT JOIN sources s ON s.id = q.source_id
          WHERE e.kind = 'quran-edition'`,
  },
  reciter: {
    religious: false,
    contentRule: "at least one recitation with at least one surah",
    sql: `SELECT e.id, e.label_ar AS labelAr, e.label_en AS labelEn, r.id IS NOT NULL AS linked, r.source_id AS sourceId,
            s.license_status AS license, s.authority,
            EXISTS (SELECT 1 FROM recitations m JOIN recitation_surahs rs ON rs.recitation_id = m.id WHERE m.reciter_id = r.id) AS contentOk
          FROM entities e LEFT JOIN reciters r ON e.id = 'reciter:mp3quran-' || r.id LEFT JOIN sources s ON s.id = r.source_id
          WHERE e.kind = 'reciter'`,
  },
  recitation: {
    religious: false,
    contentRule: "https server, riwayah and at least one surah",
    sql: `SELECT e.id, e.label_ar AS labelAr, e.label_en AS labelEn, m.id IS NOT NULL AS linked, m.source_id AS sourceId,
            s.license_status AS license, s.authority,
            m.server_url LIKE 'https://%' AND m.riwayah_id IS NOT NULL AND m.surah_count > 0 AS contentOk, m.surah_count AS coverage
          FROM entities e LEFT JOIN recitations m ON e.id = 'recitation:mp3quran-' || m.id LEFT JOIN sources s ON s.id = m.source_id
          WHERE e.kind = 'recitation'`,
  },
  riwayah: {
    religious: false,
    contentRule: "named riwayah",
    sql: `SELECT e.id, e.label_ar AS labelAr, e.label_en AS labelEn, w.id IS NOT NULL AS linked, w.source_id AS sourceId,
            s.license_status AS license, s.authority, w.name_ar IS NOT NULL AS contentOk
          FROM entities e LEFT JOIN riwayat w ON e.id = 'riwayah:mp3quran-' || w.id LEFT JOIN sources s ON s.id = w.source_id
          WHERE e.kind = 'riwayah'`,
  },
  topic: {
    religious: false,
    contentRule: "taxonomy node (structure only; no content is published under it yet)",
    sql: `SELECT e.id, e.label_ar AS labelAr, e.label_en AS labelEn, t.id IS NOT NULL AS linked, 'mihrab-taxonomy' AS sourceId,
            'n/a' AS license, 'n/a' AS authority, 1 AS contentOk
          FROM entities e LEFT JOIN topics t ON t.entity_id = e.id WHERE e.kind = 'topic'`,
  },
};

const scholarlyReviewed = new Set(
  all<{ id: string }>(
    "SELECT c.entity_id AS id FROM editorial_reviews r JOIN content_items c ON c.id = r.content_item_id WHERE r.decision = 'approve'",
  ).map((r) => r.id),
);

const result: Record<string, unknown>[] = [];
const totalEntities = (db.raw.prepare("SELECT COUNT(*) AS n FROM entities").get() as { n: number }).n;
for (const [kind, q] of Object.entries(QUERIES)) {
  const rows = all<Row>(q.sql);
  const reasons: Record<string, number> = {};
  let complete = 0;
  let documented = 0;
  const bump = (r: string) => (reasons[r] = (reasons[r] ?? 0) + 1);
  for (const r of rows) {
    const missing: string[] = [];
    if (!r.linked) missing.push("no domain record");
    if (!r.labelAr || !/[\u0621-\u064A]/.test(r.labelAr)) missing.push("no Arabic-script label");
    if (!r.labelEn || !/[A-Za-z]/.test(r.labelEn)) missing.push("no English label");
    if (!r.sourceId) missing.push("no source");
    if (!r.contentOk) missing.push(`content rule failed: ${q.contentRule}`);
    missing.forEach(bump);
    if (missing.length === 0) {
      complete++;
      const verified = r.license === "verified" && r.authority === "authoritative";
      if (verified && (!q.religious || scholarlyReviewed.has(r.id))) documented++;
    }
  }
  const licence = Object.entries(
    rows.reduce<Record<string, number>>(
      (m, r) => ((m[String(r.license)] = (m[String(r.license)] ?? 0) + 1), m),
      {},
    ),
  ).map(([k, v]) => `${k}: ${v}`);
  const coverage =
    kind === "recitation"
      ? {
          fullQuran: rows.filter((r) => r.coverage === 114).length,
          partial: rows.filter((r) => (r.coverage ?? 0) < 114).length,
        }
      : undefined;
  result.push({
    kind,
    religious: q.religious,
    total: rows.length,
    complete,
    documented,
    incomplete: rows.length - complete,
    reasons,
    licence,
    contentRule: q.contentRule,
    ...(coverage ? { coverage } : {}),
  });
}
const sum = result.reduce((n, r) => n + (r.total as number), 0);
if (sum !== totalEntities) throw new Error(`report covers ${sum} entities, database holds ${totalEntities}`);

const out = resolve(import.meta.dirname, "../../reports/review");
mkdirSync(out, { recursive: true });
writeFileSync(
  join(out, "entities.json"),
  JSON.stringify({ generatedAt: new Date().toISOString(), totalEntities, kinds: result }, null, 2) + "\n",
);
const md = [
  "# Entity report",
  "",
  `Total entities: ${totalEntities}. Definitions in scripts/review/entity-report.ts.`,
  "",
  "| Kind | Total | Complete | Documented | Incomplete | Licence of source | Reasons for incomplete |",
  "| --- | --- | --- | --- | --- | --- | --- |",
  ...result.map(
    (r) =>
      `| ${r.kind} | ${r.total} | ${r.complete} | ${r.documented} | ${r.incomplete} | ${(r.licence as string[]).join(", ")} | ${
        Object.entries(r.reasons as Record<string, number>)
          .map(([k, v]) => `${k} (${v})`)
          .join("; ") || "—"
      } |`,
  ),
  "",
];
writeFileSync(join(out, "entities.md"), md.join("\n"));
console.log(md.join("\n"));
for (const r of result) if (r.coverage) console.log(`${r.kind} coverage:`, r.coverage);
