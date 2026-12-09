/**
 * Imports the Quran and reciter datasets from their external providers into data/.
 *
 *   pnpm data:import [quran|reciters|all] [--approve "<name>"] [--new-edition-version]
 *
 * Without --approve this is a PREVIEW: everything is fetched and checked, a report is
 * written to reports/imports/, and data/ is not touched (human approval, Addendum V2 §4).
 * A change to canonical Quran text is refused unless --new-edition-version is given.
 *
 *   pnpm data:import            # Quran + reciters
 *   pnpm data:import quran      # only the Quran
 *   pnpm data:import reciters   # only reciters
 *
 * Rules (docs/source-policy.md):
 * - Sacred text is stored exactly as received. The only transform is on translations
 *   (footnote markup removed), and it is recorded in the manifest.
 * - The import cross-checks structure against a second, independent provider and
 *   refuses to write anything if a mandatory integrity check fails.
 * - Every file is checksummed in a manifest with provenance and licence status.
 */
import { appendFileSync, existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { ReciterSchema, type Reciter } from "@mihrab/audio/dataset";
import { loadRecitersDataset } from "@mihrab/audio/node";
import { historyEntry, runIngestion, type BatchWriter, type IngestionPlan } from "@mihrab/ingestion";
import { compareEditions } from "@mihrab/quran";
import type { Source } from "@mihrab/content";
import {
  verifyQuranDataset,
  verifyTranslation,
  type Ayah,
  type Surah,
  type Translation,
} from "@mihrab/quran";
import {
  CANONICAL_LOCK_FILE,
  buildEditionLock,
  editionTexts,
  loadQuranDataset,
  readCanonicalLock,
  sha256,
} from "@mihrab/quran/node";
import {
  AlQuranCloudProvider,
  Mp3QuranProvider,
  PROVIDERS,
  QuranComProvider,
  parseSurahList,
  stripTranslationMarkup,
} from "@mihrab/sources";

const ROOT = resolve(import.meta.dirname, "..");
const USER_AGENT = "MIHRAB-data-importer/0.1";
const http = { userAgent: USER_AGENT, timeoutMs: 30_000, retries: 4 };
const now = new Date().toISOString();
const argv = process.argv.slice(2);
const flag = (name: string) => {
  const i = argv.indexOf(name);
  return i >= 0 ? (argv[i + 1] ?? "") : undefined;
};
const args = {
  which: argv.find((a) => ["quran", "reciters", "all"].includes(a)) ?? "all",
  approvedBy: flag("--approve")?.trim() || undefined,
  newEditionVersion: argv.includes("--new-edition-version"),
};

function writeJson(dir: string, name: string, data: unknown, records: number) {
  const body = JSON.stringify(data, null, 1) + "\n";
  writeFileSync(join(dir, name), body);
  return { path: name, sha256: sha256(body), records };
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i] as T);
      }
    }),
  );
  return out;
}

const TRANSLATIONS = [{ resourceId: 20, id: "en-saheeh", language: "en" }] as const;

async function importQuran() {
  const qc = new QuranComProvider(http);
  const aqc = new AlQuranCloudProvider(http);
  console.log("Fetching chapters from Quran.com…");
  const chapters = await qc.chapters();
  const surahs: Surah[] = chapters
    .sort((a, b) => a.id - b.id)
    .map((c) => ({
      number: c.id,
      nameArabic: c.name_arabic,
      nameSimple: c.name_simple,
      nameComplex: c.name_complex,
      revelationPlace: c.revelation_place,
      revelationOrder: c.revelation_order,
      bismillahPre: c.bismillah_pre,
      versesCount: c.verses_count,
      pages: c.pages,
    }));

  console.log("Fetching verses (114 chapters)…");
  let done = 0;
  const perChapter = await mapLimit(surahs, 4, async (s) => {
    const verses = await qc.versesByChapter(
      s.number,
      TRANSLATIONS.map((t) => t.resourceId),
    );
    process.stdout.write(`\r  ${++done}/114`);
    return verses;
  });
  process.stdout.write("\n");

  const ayahs: Ayah[] = [];
  const translations: Translation[] = TRANSLATIONS.map((t) => ({
    id: t.id,
    language: t.language,
    name: "Saheeh International",
    author: "Saheeh International",
    sourceId: `${PROVIDERS.quranCom.id}-translation-${t.resourceId}`,
    verses: {},
  }));
  perChapter.forEach((verses, i) => {
    const surah = i + 1;
    for (const v of verses) {
      const [s, a] = v.verse_key.split(":").map(Number);
      if (s !== surah || a !== v.verse_number)
        throw new Error(`Unexpected verse key ${v.verse_key} in chapter ${surah}`);
      ayahs.push({
        key: v.verse_key,
        surah,
        ayah: v.verse_number,
        juz: v.juz_number,
        hizb: v.hizb_number,
        rub: v.rub_el_hizb_number,
        page: v.page_number,
        ruku: v.ruku_number,
        manzil: v.manzil_number,
        sajdah: v.sajdah_number,
        textUthmani: v.text_uthmani,
        textSimple: v.text_imlaei_simple,
      });
      TRANSLATIONS.forEach((t, ti) => {
        const tr = v.translations?.find((x) => x.resource_id === t.resourceId);
        if (tr) (translations[ti] as Translation).verses[v.verse_key] = stripTranslationMarkup(tr.text);
      });
    }
  });

  console.log("Cross-checking against AlQuran.cloud…");
  const meta = await aqc.meta();
  type CheckStatus = "passed" | "failed" | "needs_review";
  const crossChecks: { name: string; against: string; status: CheckStatus; detail: string }[] = [];
  const reviewItems: { topic: string; note: string; positions: { sourceId: string; refs: string[] }[] }[] =
    [];
  const check = (name: string, passed: boolean, detail: string, onFail: CheckStatus = "failed") =>
    crossChecks.push({
      name,
      against: PROVIDERS.alQuranCloud.id,
      status: passed ? "passed" : onFail,
      detail,
    });
  check("total verses", meta.ayahs.count === ayahs.length, `${meta.ayahs.count} vs ${ayahs.length}`);
  const countDiffs = meta.surahs.references.filter(
    (r) => surahs[r.number - 1]?.versesCount !== r.numberOfAyahs,
  );
  check(
    "verses per surah",
    countDiffs.length === 0 && meta.surahs.count === 114,
    countDiffs.length ? `differs for ${countDiffs.map((d) => d.number).join(",")}` : "all 114 match",
  );
  const juzStarts = ayahs.filter((a, i) => i === 0 || ayahs[i - 1]?.juz !== a.juz).map((a) => a.key);
  const metaJuz = meta.juzs.references.map((r) => `${r.surah}:${r.ayah}`);
  check(
    "juz start verses",
    JSON.stringify(juzStarts) === JSON.stringify(metaJuz),
    juzStarts.length === metaJuz.length ? "30 starts compared" : `${juzStarts.length} vs ${metaJuz.length}`,
  );
  const sajdahs = ayahs.filter((a) => a.sajdah !== null).map((a) => a.key);
  const metaSajdahs = meta.sajdas.references.map((r) => `${r.surah}:${r.ayah}`);
  const onlyPrimary = sajdahs.filter((k) => !metaSajdahs.includes(k));
  const onlyOther = metaSajdahs.filter((k) => !sajdahs.includes(k));
  const sajdahSame = onlyPrimary.length === 0 && onlyOther.length === 0;
  // The number of prostration verses differs between schools of fiqh, so a difference here is
  // recorded for scholarly review rather than "fixed" by picking one side.
  check(
    "sajdah verses",
    sajdahSame,
    sajdahSame
      ? `${sajdahs.length} positions match`
      : `primary ${sajdahs.length}, other ${metaSajdahs.length}; only in other: ${onlyOther.join(" ") || "-"}; only in primary: ${onlyPrimary.join(" ") || "-"}`,
    "needs_review",
  );
  if (!sajdahSame)
    reviewItems.push({
      topic: "sajdah-positions",
      note: "Providers list different prostration (sajdah) verses. Scholars and schools differ on their number; markers are shown attributed to the primary source until a qualified reviewer approves the presentation.",
      positions: [
        { sourceId: PROVIDERS.quranCom.id, refs: sajdahs },
        { sourceId: PROVIDERS.alQuranCloud.id, refs: metaSajdahs },
      ],
    });
  check("page count", meta.pages.count === Math.max(...ayahs.map((a) => a.page)), `${meta.pages.count}`);

  const issues = [
    ...verifyQuranDataset(surahs, ayahs),
    ...translations.flatMap((t) => verifyTranslation(t, ayahs)),
  ];
  const failedCross = crossChecks.filter((c) => c.status === "failed");
  for (const c of crossChecks)
    console.log(`  ${{ passed: "✓", failed: "✗", needs_review: "?" }[c.status]} ${c.name}: ${c.detail}`);
  if (issues.length || failedCross.length) {
    console.error(
      `Integrity FAILED (${issues.length} issues, ${failedCross.length} cross-check failures). Nothing written.`,
    );
    for (const i of issues.slice(0, 30)) console.error(`  - [${i.code}] ${i.ref ?? ""} ${i.message}`);
    process.exit(1);
  }

  // ---- Sacred text integrity: compare with the canonical lock before anything is written ----
  const dir = join(ROOT, "data/quran");
  const lock = readCanonicalLock(dir);
  const candidate = { ayahs, translations };
  const editionIds = ["uthmani", "simple", ...translations.map((t) => t.id)];
  const versions: Record<string, number> = {};
  const changes: {
    edition: string;
    changed: number;
    onlyInNew: number;
    onlyInOld: number;
    sample: unknown[];
  }[] = [];
  let oldDataset: ReturnType<typeof loadQuranDataset> | null = null;
  try {
    oldDataset = loadQuranDataset(dir);
  } catch (err) {
    console.warn(`  (no readable previous dataset: ${(err as Error).message})`);
  }
  for (const id of editionIds) {
    const locked = lock?.editions[id];
    const next = buildEditionLock(candidate, id, locked?.version ?? 1);
    if (!locked || locked.sha256 === next.sha256) {
      versions[id] = locked?.version ?? 1;
      continue;
    }
    const cmp = oldDataset
      ? compareEditions(editionTexts(oldDataset, id), editionTexts(candidate, id))
      : { changed: [], onlyInA: [], onlyInB: [] };
    changes.push({
      edition: id,
      changed: cmp.changed.length,
      onlyInNew: cmp.onlyInB.length,
      onlyInOld: cmp.onlyInA.length,
      sample: cmp.changed.slice(0, 10),
    });
    versions[id] = locked.version + 1;
  }
  if (changes.length) {
    console.log("  ! canonical text differs from the lock:");
    for (const c of changes)
      console.log(
        `    ${c.edition}: ${c.changed} changed verse(s), ${c.onlyInNew} new, ${c.onlyInOld} missing`,
      );
    if (!args.newEditionVersion) {
      writeReport("quran", { status: "blocked", reason: "canonical text changed", changes });
      console.error(
        "Blocked: a text change needs --new-edition-version (and scholarly review). Nothing written.",
      );
      process.exitCode = 1;
      return;
    }
  } else console.log("  ✓ canonical text identical to the lock");

  const sources: Source[] = [
    {
      id: PROVIDERS.quranCom.id,
      kind: "api",
      title: "Quran.com API v4 — chapters, Uthmani and simple script, verse layout",
      titleAr: "واجهة Quran.com البرمجية — بيانات السور والنص العثماني والإملائي وتقسيم الآيات",
      url: PROVIDERS.quranCom.baseUrl,
      docsUrl: "https://api-docs.quran.com",
      retrievedAt: now,
      licenseStatus: "pending",
      licenseNote: PROVIDERS.quranCom.notes,
      authority: "unassessed",
    },
    {
      id: `${PROVIDERS.quranCom.id}-translation-20`,
      kind: "api",
      title: "Saheeh International English translation (via Quran.com resource 20)",
      author: "Saheeh International",
      url: `${PROVIDERS.quranCom.baseUrl}/quran/translations/20`,
      retrievedAt: now,
      licenseStatus: "pending",
      licenseNote:
        "Published translation under copyright. Its rights holder's permission/terms must be confirmed before production; until then shown only in development and staging.",
      authority: "unassessed",
    },
    {
      id: PROVIDERS.alQuranCloud.id,
      kind: "api",
      title: "AlQuran.cloud API v1 — metadata used for cross-checking only",
      url: `${PROVIDERS.alQuranCloud.baseUrl}/meta`,
      retrievedAt: now,
      licenseStatus: "pending",
      licenseNote: PROVIDERS.alQuranCloud.notes,
      authority: "non_authoritative",
    },
  ];
  const editionMeta = (id: string) => oldDataset?.manifest.editions.find((e) => e.id === id);
  const editions = [
    {
      id: "uthmani",
      kind: "script" as const,
      language: "ar",
      field: "textUthmani",
      sourceId: PROVIDERS.quranCom.id,
      transforms: [] as string[],
    },
    {
      id: "simple",
      kind: "script" as const,
      language: "ar",
      field: "textSimple",
      sourceId: PROVIDERS.quranCom.id,
      transforms: [] as string[],
    },
    ...translations.map((t) => ({
      id: t.id,
      kind: "translation" as const,
      language: t.language,
      field: `translation-${t.id}.json`,
      sourceId: t.sourceId,
      transforms: ["removed <sup foot_note> footnote markers and HTML tags", "collapsed repeated whitespace"],
    })),
  ].map((e) => ({
    ...e,
    version: versions[e.id] ?? 1,
    script: editionMeta(e.id)?.script,
    orthography: editionMeta(e.id)?.orthography,
  }));

  if (!args.approvedBy) {
    writeReport("quran", {
      status: "previewed",
      surahs: surahs.length,
      ayahs: ayahs.length,
      editions,
      crossChecks,
      reviewItems,
      changes,
    });
    console.log(
      'Preview only: re-run with --approve "<your name>" to write the dataset (human approval, Addendum V2 §4).',
    );
    return;
  }

  // ---- Apply: write to a staging directory, then swap atomically; keep a backup for rollback ----
  const staging = `${dir}.staging`;
  rmSync(staging, { recursive: true, force: true });
  mkdirSync(staging, { recursive: true });
  const files = [
    writeJson(staging, "surahs.json", surahs, surahs.length),
    writeJson(staging, "ayahs.json", ayahs, ayahs.length),
    ...translations.map((t) =>
      writeJson(staging, `translation-${t.id}.json`, t, Object.keys(t.verses).length),
    ),
  ];
  const manifest = {
    dataset: "quran" as const,
    schemaVersion: 1 as const,
    generatedAt: now,
    approvedBy: args.approvedBy,
    sources,
    editions,
    crossChecks,
    reviewItems,
    files,
  };
  writeFileSync(join(staging, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  const newLock = {
    lockVersion: 1 as const,
    note:
      lock?.note ??
      "Canonical Quran text checksums. Do not edit by hand; changes require a new edition version via the importer.",
    editions: Object.fromEntries(
      editionIds.map((id) => [id, buildEditionLock(candidate, id, versions[id] ?? 1)]),
    ),
  };
  writeFileSync(join(staging, CANONICAL_LOCK_FILE), JSON.stringify(newLock, null, 2) + "\n");
  loadQuranDataset(staging); // re-validate what was written before swapping
  swapDirectory(dir, staging);
  appendHistory({
    dataset: "quran",
    action: "import",
    approvedBy: args.approvedBy,
    textChanged: changes.length > 0,
    versions,
    changes: changes.map(({ sample: _s, ...c }) => c),
  });
  console.log(
    `Quran dataset written: ${surahs.length} surahs, ${ayahs.length} verses, ${translations.length} translation(s).`,
  );
}

/** Reciters through the reusable ingestion pipeline (Addendum V2 §4). */
async function importReciters() {
  const mp = new Mp3QuranProvider(http);
  console.log("Fetching reciters, riwayat and recitation types from MP3Quran…");
  const [rAr, rEn, wAr, wEn, mAr, mEn] = await Promise.all([
    mp.reciters("ar"),
    mp.reciters("eng"),
    mp.riwayat("ar"),
    mp.riwayat("eng"),
    mp.moshafTypes("ar"),
    mp.moshafTypes("eng"),
  ]);
  const enReciter = new Map(rEn.map((r) => [r.id, r]));
  const enRiwayah = new Map(wEn.map((r) => [r.id, r.name]));
  const enType = new Map(mEn.map((m) => [m.id, m.name]));
  const riwayat = wAr.map((w) => ({ id: w.id, nameAr: w.name, nameEn: enRiwayah.get(w.id) ?? null }));
  const moshafTypes = mAr.map((m) => ({ id: m.id, nameAr: m.name, nameEn: enType.get(m.id) ?? null }));
  const riwayahIds = new Set(riwayat.map((r) => r.id));
  const source: Source = {
    id: PROVIDERS.mp3quran.id,
    kind: "api",
    title: "MP3Quran API v3 — reciters, recitations, riwayat",
    titleAr: "واجهة MP3Quran البرمجية — القرّاء والمصاحف والروايات",
    url: PROVIDERS.mp3quran.baseUrl,
    docsUrl: "https://mp3quran.net/api",
    retrievedAt: now,
    licenseStatus: "pending",
    licenseNote: PROVIDERS.mp3quran.notes,
    authority: "unassessed",
  };

  const plan: IngestionPlan<Reciter> = {
    dataset: "reciters",
    source: {
      id: source.id,
      licenseStatus: source.licenseStatus,
      registeredBy: args.approvedBy ?? "importer",
    },
    records: () => [...rAr].sort((a, b) => a.id - b.id).map((raw, i) => ({ raw, at: i + 1 })),
    validate: (raw) => {
      const r = raw as (typeof rAr)[number];
      try {
        const en = enReciter.get(r.id);
        const rec = {
          id: r.id,
          nameAr: r.name.trim(),
          nameEn: en?.name.trim() || null,
          recitations: r.moshaf.map((m) => ({
            id: m.id,
            nameAr: m.name,
            nameEn: en?.moshaf.find((x) => x.id === m.id)?.name ?? null,
            riwayahId: m.rewaya_id,
            moshafTypeId: m.moshaf_type,
            server: m.server,
            surahs: parseSurahList(m.surah_list),
          })),
        };
        const parsed = ReciterSchema.safeParse(rec);
        return parsed.success
          ? { ok: true, value: parsed.data }
          : { ok: false, errors: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) };
      } catch (err) {
        return { ok: false, errors: [(err as Error).message] };
      }
    },
    key: (r) => String(r.id),
    references: (r) =>
      r.recitations
        .filter((m) => !riwayahIds.has(m.riwayahId))
        .map((m) => `recitation ${m.id}: unknown riwayah ${m.riwayahId}`),
    resolve: (recs) => {
      const seen = new Set<number>();
      const dup: string[] = [];
      for (const m of recs.flatMap((r) => r.recitations)) {
        if (seen.has(m.id)) dup.push(`recitation id ${m.id} appears under two reciters`);
        seen.add(m.id);
      }
      return dup;
    },
  };

  const dir = join(ROOT, "data/reciters");
  const staging = `${dir}.staging`;
  const collected: Reciter[] = [];
  const writer: BatchWriter<Reciter> = {
    begin: async () => {
      rmSync(staging, { recursive: true, force: true });
      mkdirSync(staging, { recursive: true });
    },
    write: async (batch) => void collected.push(...batch),
    commit: async () => {
      const files = [
        writeJson(staging, "reciters.json", collected, collected.length),
        writeJson(staging, "riwayat.json", riwayat, riwayat.length),
        writeJson(staging, "moshaf-types.json", moshafTypes, moshafTypes.length),
      ];
      writeFileSync(
        join(staging, "manifest.json"),
        JSON.stringify(
          {
            dataset: "reciters",
            schemaVersion: 1,
            generatedAt: now,
            approvedBy: args.approvedBy,
            sources: [source],
            warnings: [],
            files,
          },
          null,
          2,
        ) + "\n",
      );
      loadRecitersDataset(staging); // re-validate before swapping
      swapDirectory(dir, staging);
    },
    rollback: async () => {
      rmSync(staging, { recursive: true, force: true });
      if (existsSync(`${dir}.backup`) && !existsSync(dir)) renameSync(`${dir}.backup`, dir);
    },
  };
  const report = await runIngestion(plan, {
    runId: `reciters-${now.replace(/[:.]/g, "-")}`,
    mode: args.approvedBy ? "apply" : "preview",
    ...(args.approvedBy ? { approvedBy: args.approvedBy } : {}),
    writer,
  });
  writeReport("reciters", report);
  for (const st of report.stages) console.log(`  ${st.ok ? "✓" : "✗"} ${st.stage}: ${st.detail}`);
  for (const w of report.warnings) console.log(`  ! ${w}`);
  if (report.status === "applied") appendHistory({ ...historyEntry(report), approvedBy: args.approvedBy });
  if (report.status === "previewed")
    console.log('Preview only: re-run with --approve "<your name>" to write the dataset.');
  if (report.status === "blocked" || report.status === "failed") process.exitCode = 1;
  console.log(`Reciters: ${report.status} — ${report.counts.valid} valid of ${report.counts.read}.`);
}

function writeReport(dataset: string, report: unknown) {
  const dir = join(ROOT, "reports/imports");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${dataset}-${now.replace(/[:.]/g, "-")}.json`);
  writeFileSync(file, JSON.stringify(report, null, 2) + "\n");
  console.log(`  report: ${file.replace(ROOT + "/", "")}`);
}

function appendHistory(entry: Record<string, unknown>) {
  appendFileSync(
    join(ROOT, "data/import-history.jsonl"),
    JSON.stringify({
      at: new Date().toISOString(),
      actor: { type: "human", id: args.approvedBy },
      ...entry,
    }) + "\n",
  );
}

/** Replace `dir` with `staging`, keeping the previous version as `<dir>.backup` until the swap succeeds. */
function swapDirectory(dir: string, staging: string) {
  const backup = `${dir}.backup`;
  rmSync(backup, { recursive: true, force: true });
  if (existsSync(dir)) renameSync(dir, backup);
  try {
    renameSync(staging, dir);
  } catch (err) {
    if (existsSync(backup)) renameSync(backup, dir);
    throw err;
  }
  rmSync(backup, { recursive: true, force: true });
}

const which = args.which;
if (which === "all" || which === "quran") await importQuran();
if (which === "all" || which === "reciters") await importReciters();
