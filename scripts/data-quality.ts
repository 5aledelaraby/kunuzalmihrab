/**
 * Data quality report (Addendum V2 §12). Builds the database from the verified datasets
 * exactly as D1 is seeded, then checks it. Critical failures exit non-zero and block CI
 * and publication.
 *
 *   pnpm data:quality                 report to reports/data-quality.{json,md}
 *   pnpm data:quality --check-media   also sample audio URLs over the network
 *
 * Automated checks verify structure and consistency only — never religious authenticity.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dataDir, quranDir, recitersDir } from "./data-dir";
import { registerIssues } from "./licence-register";
import { join } from "node:path";
import { verifyReciters } from "@mihrab/audio/dataset";
import { loadRecitersDataset } from "@mihrab/audio/node";
import {
  buildFullSeed,
  createMigratedDatabase,
  execStatements,
  migrationSafetyIssues,
} from "@mihrab/database/node";
import { PREDICATES, parseEntityId, type Predicate } from "@mihrab/knowledge-core";
import { verifyQuranDataset, verifyTranslation } from "@mihrab/quran";
import {
  checkCanonicalLock,
  editionTexts,
  loadQuranDataset,
  readCanonicalLock,
  sha256,
  textChecksum,
} from "@mihrab/quran/node";

type Severity = "critical" | "warning" | "info";
interface Check {
  id: string;
  title: string;
  severity: Severity;
  passed: boolean;
  detail: string;
}
const checks: Check[] = [];
const add = (id: string, title: string, severity: Severity, passed: boolean, detail: string) =>
  checks.push({ id, title, severity, passed, detail });

const DATA = dataDir();
const QURAN = quranDir(DATA);
const RECITERS = recitersDir(DATA);
const quran = loadQuranDataset(QURAN);
const reciters = loadRecitersDataset(RECITERS);
const db = createMigratedDatabase();
execStatements(
  db.raw,
  buildFullSeed({
    quran: { ...quran, manifestSha: sha256(readFileSync(join(QURAN, "manifest.json"))) },
    reciters: {
      sources: reciters.manifest.sources,
      manifestSha: sha256(readFileSync(join(RECITERS, "manifest.json"))),
      generatedAt: reciters.manifest.generatedAt,
      reciters: reciters.reciters,
      riwayat: reciters.riwayat,
      moshafTypes: reciters.moshafTypes,
      approvedBy: (reciters.manifest as { approvedBy?: string | null }).approvedBy ?? null,
    },
  }),
);
const n = (sql: string) => Number((db.raw.prepare(sql).get() as { n: number }).n);

// ---- Sacred text ----
const qIssues = verifyQuranDataset(quran.surahs, quran.ayahs);
add(
  "quran.structure",
  "Quran structure, numbering and text",
  "critical",
  qIssues.length === 0,
  qIssues.length
    ? qIssues
        .slice(0, 5)
        .map((i) => i.message)
        .join("; ")
    : "114 surahs, 6236 verses, contiguous numbering, Arabic-only text",
);
const lock = readCanonicalLock(QURAN);
const lockIssues = lock ? checkCanonicalLock(quran, lock) : [{ message: "no canonical lock" }];
add(
  "quran.canonical-lock",
  "No unexpected change to canonical Quran editions",
  "critical",
  lockIssues.length === 0,
  lockIssues.length
    ? lockIssues.map((i) => i.message).join("; ")
    : `matches lock for ${Object.keys(lock?.editions ?? {}).join(", ")}`,
);
const editions = db.raw.prepare("SELECT id, status, text_checksum AS sum FROM quran_editions").all() as {
  id: string;
  status: string;
  sum: string;
}[];
const badEditions = editions.filter(
  (e) => e.status !== "active" || e.sum !== textChecksum(editionTexts(quran, e.id)),
);
add(
  "quran.db-checksums",
  "Database edition checksums match the canonical text",
  "critical",
  badEditions.length === 0,
  badEditions.length
    ? badEditions.map((e) => e.id).join(", ")
    : `${editions.length} editions active and checksummed`,
);
const trIssues = quran.translations.flatMap((t) => verifyTranslation(t, quran.ayahs));
add(
  "quran.translations",
  "Translations complete and free of markup",
  "critical",
  trIssues.length === 0,
  `${quran.translations.length} translation(s); ${trIssues.length} issue(s)`,
);
const trProv = n(
  "SELECT COUNT(*) AS n FROM quran_editions e LEFT JOIN entity_references r ON r.entity_id = 'quran-edition:' || e.id || '@' || e.version AND r.role = 'primary' WHERE e.kind = 'translation' AND r.id IS NULL",
);
add(
  "provenance.translations",
  "Every translation edition has a primary source reference",
  "critical",
  trProv === 0,
  `${trProv} without provenance`,
);

// ---- Database integrity ----
const fk = db.raw.prepare("PRAGMA foreign_key_check").all();
add("db.foreign-keys", "No broken foreign keys", "critical", fk.length === 0, `${fk.length} violation(s)`);
const dupAyah = n(
  "SELECT COUNT(*) AS n FROM (SELECT surah, ayah FROM ayahs GROUP BY surah, ayah HAVING COUNT(*) > 1)",
);
const dupEntity = n(
  "SELECT COUNT(*) AS n FROM (SELECT lower(label_en) || kind AS k FROM entities WHERE kind = 'reciter' AND label_en IS NOT NULL GROUP BY k HAVING COUNT(*) > 1)",
);
add("db.duplicates", "No duplicate verses", "critical", dupAyah === 0, `${dupAyah} duplicate verse keys`);
add(
  "db.duplicate-reciters",
  "Possible duplicate reciter records (same English name)",
  "warning",
  dupEntity === 0,
  `${dupEntity} name collision(s) to review`,
);
const missingEntities =
  n(
    "SELECT COUNT(*) AS n FROM ayahs a LEFT JOIN entities e ON e.id = 'ayah:' || a.surah || ':' || a.ayah WHERE e.id IS NULL",
  ) +
  n(
    "SELECT COUNT(*) AS n FROM reciters r LEFT JOIN entities e ON e.id = 'reciter:mp3quran-' || r.id WHERE e.id IS NULL",
  );
add(
  "core.identity",
  "Every verse and reciter has a stable entity identity",
  "critical",
  missingEntities === 0,
  `${missingEntities} missing`,
);
const badIds = (db.raw.prepare("SELECT id FROM entities").all() as { id: string }[]).filter(
  (e) => !parseEntityId(e.id).ok,
);
add(
  "core.ids",
  "Entity ids are valid for their kind",
  "critical",
  badIds.length === 0,
  badIds.length
    ? badIds
        .slice(0, 5)
        .map((e) => e.id)
        .join(", ")
    : "all valid",
);

// ---- Provenance ----
const noSource =
  n("SELECT COUNT(*) AS n FROM ayahs WHERE source_id IS NULL") +
  n("SELECT COUNT(*) AS n FROM recitations WHERE source_id IS NULL");
add(
  "provenance.sources",
  "Every record names its source",
  "critical",
  noSource === 0,
  `${noSource} without source`,
);
const refs = db.raw
  .prepare("SELECT verse_ref AS v FROM entity_references WHERE verse_ref IS NOT NULL")
  .all() as { v: string }[];
const counts = quran.surahs.map((s) => s.versesCount);
const badRefs = refs.filter((r) => {
  const [s, range = ""] = r.v.split(":");
  const [from, to = from] = range.split("-").map(Number);
  const c = counts[Number(s) - 1];
  return !c || !from || from > c || (to ?? from) > c;
});
add(
  "provenance.verse-refs",
  "Verse references point to existing verses",
  "critical",
  badRefs.length === 0,
  `${refs.length} checked, ${badRefs.length} invalid`,
);
const unverified = n("SELECT COUNT(*) AS n FROM sources WHERE license_status <> 'verified'");
add(
  "licence.sources",
  "Sources with unverified licences (shown in production while the licence gate is off, docs/licence-gate.md)",
  "warning",
  unverified === 0,
  `${unverified} source(s) not verified`,
);
const unapproved = n("SELECT COUNT(*) AS n FROM import_runs WHERE approved_by IS NULL");
add(
  "imports.approval",
  "Imported datasets approved by a named human",
  "warning",
  unapproved === 0,
  `${unapproved} dataset(s) applied before the approval gate; owner approval pending`,
);

// ---- Knowledge graph ----
const rels = db.raw
  .prepare(
    "SELECT r.predicate, s.kind AS sk, o.kind AS ok FROM relationships r JOIN entities s ON s.id = r.subject_id JOIN entities o ON o.id = r.object_id",
  )
  .all() as { predicate: Predicate; sk: string; ok: string }[];
const badRels = rels.filter((r) => {
  const d = PREDICATES[r.predicate];
  return (
    (d.subjects !== "*" && !(d.subjects as readonly string[]).includes(r.sk)) ||
    (d.objects !== "*" && !(d.objects as readonly string[]).includes(r.ok))
  );
});
add(
  "graph.targets",
  "Relationship subjects/objects have allowed kinds",
  "critical",
  badRels.length === 0,
  `${rels.length} stored relationship(s), ${badRels.length} invalid`,
);

// ---- Hadith (no data yet) ----
const hadithNoGrader = n(
  "SELECT COUNT(*) AS n FROM hadith_gradings WHERE grader_entity_id IS NULL OR reference_id IS NULL",
);
add(
  "hadith.metadata",
  "Hadith gradings are attributed",
  "critical",
  hadithNoGrader === 0,
  `${n("SELECT COUNT(*) AS n FROM hadiths")} hadith records (none imported yet)`,
);

// ---- Reciters and media ----
const rIssues = verifyReciters(reciters.reciters, reciters.riwayat);
add(
  "audio.references",
  "Reciter dataset references are consistent",
  "critical",
  rIssues.length === 0,
  `${rIssues.length} issue(s)`,
);
const insecure = n("SELECT COUNT(*) AS n FROM recitations WHERE server_url NOT LIKE 'https://%'");
add("audio.https", "All audio servers use https", "critical", insecure === 0, `${insecure} insecure`);
if (process.argv.includes("--check-media")) {
  const sample = (
    db.raw
      .prepare(
        "SELECT server_url AS s, (SELECT MIN(surah) FROM recitation_surahs WHERE recitation_id = r.id) AS surah FROM recitations r ORDER BY random() LIMIT 20",
      )
      .all() as { s: string; surah: number }[]
  ).map((r) => `${r.s.replace(/\/?$/, "/")}${String(r.surah).padStart(3, "0")}.mp3`);
  const results = await Promise.all(
    sample.map(async (u) => {
      try {
        const res = await fetch(u, {
          method: "HEAD",
          redirect: "follow",
          signal: AbortSignal.timeout(15000),
        });
        return { u, ok: res.ok, status: res.status };
      } catch (err) {
        return { u, ok: false, status: String((err as Error).message) };
      }
    }),
  );
  const broken = results.filter((r) => !r.ok);
  add(
    "audio.media-urls",
    "Sampled audio URLs respond",
    "warning",
    broken.length === 0,
    `${sample.length} sampled, ${broken.length} failed${
      broken.length
        ? `: ${broken
            .slice(0, 3)
            .map((b) => `${b.u} (${b.status})`)
            .join(", ")}`
        : ""
    }`,
  );
}

// ---- Migrations ----
const migIssues = migrationSafetyIssues();
add(
  "db.migration-safety",
  "Destructive migrations are declared and guarded",
  "critical",
  migIssues.length === 0,
  migIssues.join("; ") || "all migrations pass",
);

// ---- Licences per file ----
const reg = registerIssues(DATA);
add(
  "data.licence-register",
  "Every data file has a licence entry and is unchanged since",
  "critical",
  reg.critical.length === 0,
  reg.critical.join("; ") || "all data files registered",
);
add(
  "data.licence-status",
  "Every data file may be held as it is (published terms)",
  "warning",
  reg.warnings.length === 0,
  reg.warnings.join("; ") || "all compliant or own work",
);

// ---- Report ----
const critical = checks.filter((c) => !c.passed && c.severity === "critical");
const out = join(DATA, "../reports");
mkdirSync(out, { recursive: true });
const summary = {
  generatedAt: new Date().toISOString(),
  note: "Automated checks verify structure and consistency only, never religious authenticity.",
  passed: critical.length === 0,
  checks,
};
writeFileSync(join(out, "data-quality.json"), JSON.stringify(summary, null, 2) + "\n");
const icon = (c: Check) => (c.passed ? "✅" : c.severity === "critical" ? "❌" : "⚠️");
writeFileSync(
  join(out, "data-quality.md"),
  [
    `# Data quality report`,
    ``,
    `Generated ${summary.generatedAt}. ${summary.note}`,
    ``,
    `| | Check | Severity | Detail |`,
    `| --- | --- | --- | --- |`,
    ...checks.map(
      (c) => `| ${icon(c)} | ${c.title} | ${c.severity} | ${c.detail.replace(/[\\|]/g, "\\$&")} |`,
    ),
    ``,
  ].join("\n"),
);
for (const c of checks) console.log(`${icon(c)} ${c.title} — ${c.detail}`);
console.log(
  critical.length
    ? `\n${critical.length} critical failure(s): publication blocked.`
    : "\nNo critical failures.",
);
process.exitCode = critical.length ? 1 : 0;
