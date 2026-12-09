import type { Source } from "@mihrab/content";
import { flattenTaxonomy } from "@mihrab/content/taxonomy";
import { ENTITY_KINDS, ids } from "@mihrab/knowledge-core";
import type { Ayah, QuranManifest, Surah, Translation } from "@mihrab/quran";
import { editionTexts, textChecksum } from "@mihrab/quran/node";
import { normalizeArabic, normalizeName } from "@mihrab/search";

/** Minimal shapes of the reciter dataset (kept structural to avoid a dependency on @mihrab/audio). */
export interface SeedReciter {
  id: number;
  nameAr: string;
  nameEn: string | null;
  recitations: {
    id: number;
    nameAr: string;
    nameEn: string | null;
    riwayahId: number;
    moshafTypeId: number;
    server: string;
    surahs: number[];
  }[];
}
export interface SeedNamed {
  id: number;
  nameAr: string;
  nameEn: string | null;
}

export function sqlLiteral(v: unknown): string {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") {
    if (!Number.isFinite(v)) throw new Error(`Non-finite number in seed: ${v}`);
    return String(v);
  }
  if (typeof v === "boolean") return v ? "1" : "0";
  if (typeof v === "string") return `'${v.replace(/'/g, "''")}'`;
  throw new Error(`Unsupported seed value: ${typeof v}`);
}

/** Multi-row INSERTs, `rowsPerStatement` rows each. */
export function insertRows(
  table: string,
  columns: string[],
  rows: unknown[][],
  rowsPerStatement = 100,
): string[] {
  const out: string[] = [];
  for (let i = 0; i < rows.length; i += rowsPerStatement) {
    const chunk = rows.slice(i, i + rowsPerStatement);
    out.push(
      `INSERT INTO ${table} (${columns.join(", ")}) VALUES\n${chunk.map((r) => `(${r.map(sqlLiteral).join(", ")})`).join(",\n")};`,
    );
  }
  return out;
}

function sourceRows(sources: Source[]): unknown[][] {
  return sources.map((s) => [
    s.id,
    s.kind,
    s.title,
    s.titleAr ?? null,
    s.author ?? null,
    s.publisher ?? null,
    s.edition ?? null,
    s.url ?? null,
    s.docsUrl ?? null,
    s.termsUrl ?? null,
    s.retrievedAt,
    s.verifiedAt ?? null,
    s.reviewer ?? null,
    s.licenseStatus,
    s.licenseNote,
    s.attribution ?? null,
    s.authority ?? "unassessed",
  ]);
}

/** Entity kinds registry (from @mihrab/knowledge-core) and the taxonomy topics as entities. */
export function registrySeed(): string[] {
  const kinds = Object.entries(ENTITY_KINDS).map(([id, k]) => [id, k.module, k.description]);
  const topics = flattenTaxonomy();
  return [
    ...insertRows("entity_kinds", ["id", "module", "description"], kinds),
    ...insertRows(
      "entities",
      ["id", "kind", "label_ar", "label_en"],
      topics.map((t) => [`topic:${t.path}`, "topic", t.ar, t.en]),
    ),
    ...insertRows(
      "topics",
      ["path", "name_ar", "name_en", "status", "entity_id"],
      topics.map((t) => [t.path, t.ar, t.en, t.status, `topic:${t.path}`]),
    ),
    ...topics
      .filter((t) => t.path.includes("/"))
      .map(
        (t) =>
          `UPDATE topics SET parent_id = (SELECT id FROM topics WHERE path = ${sqlLiteral(t.path.slice(0, t.path.lastIndexOf("/")))}) WHERE path = ${sqlLiteral(t.path)};`,
      ),
  ];
}
const SOURCE_COLUMNS = [
  "id",
  "kind",
  "title",
  "title_ar",
  "author",
  "publisher",
  "edition",
  "url",
  "docs_url",
  "terms_url",
  "retrieved_at",
  "verified_at",
  "reviewer",
  "license_status",
  "license_note",
  "attribution",
  "authority",
];

/** Display labels of the known editions (UI names, not religious content). */
const EDITION_LABELS: Record<string, { ar: string; en: string }> = {
  uthmani: { ar: "المصحف بالرسم العثماني", en: "Quran — Uthmani script" },
  simple: { ar: "المصحف بالرسم الإملائي", en: "Quran — simple script" },
  "en-saheeh": {
    ar: "ترجمة معاني القرآن بالإنجليزية — صحيح إنترناشيونال",
    en: "English translation — Saheeh International",
  },
};

export interface QuranSeedInput {
  manifest: QuranManifest;
  manifestSha: string;
  surahs: Surah[];
  ayahs: Ayah[];
  translations: Translation[];
}

export function quranSeed(d: QuranSeedInput): string[] {
  const primary = d.manifest.editions.find((e) => e.id === "uthmani")?.sourceId;
  if (!primary) throw new Error("manifest has no uthmani edition");
  const stmts: string[] = [];
  stmts.push(...insertRows("sources", SOURCE_COLUMNS, sourceRows(d.manifest.sources)));
  stmts.push(
    ...insertRows(
      "quran_editions",
      [
        "id",
        "kind",
        "language",
        "name",
        "author",
        "source_id",
        "transforms",
        "version",
        "status",
        "script",
        "orthography",
      ],
      d.manifest.editions.map((e) => {
        const t = d.translations.find((x) => x.id === e.id);
        const name =
          e.kind === "script"
            ? e.id === "uthmani"
              ? "Uthmani script"
              : "Simple (imla'i) script"
            : (t?.name ?? e.id);
        // Inserted as draft; activated with its checksum after its text is loaded.
        return [
          e.id,
          e.kind,
          e.language,
          name,
          t?.author ?? null,
          e.sourceId,
          JSON.stringify(e.transforms),
          e.version,
          "draft",
          e.script ?? null,
          e.orthography ?? null,
        ];
      }),
    ),
  );
  stmts.push(
    ...insertRows(
      "surahs",
      [
        "number",
        "name_arabic",
        "name_simple",
        "name_complex",
        "revelation_place",
        "revelation_order",
        "bismillah_pre",
        "verses_count",
        "page_start",
        "page_end",
        "source_id",
      ],
      d.surahs.map((s) => [
        s.number,
        s.nameArabic,
        s.nameSimple,
        s.nameComplex,
        s.revelationPlace,
        s.revelationOrder,
        s.bismillahPre,
        s.versesCount,
        s.pages[0],
        s.pages[1],
        primary,
      ]),
    ),
  );
  stmts.push(
    ...insertRows(
      "ayahs",
      ["id", "surah", "ayah", "juz", "hizb", "rub", "page", "ruku", "manzil", "sajdah", "source_id"],
      d.ayahs.map((a, i) => [
        i + 1,
        a.surah,
        a.ayah,
        a.juz,
        a.hizb,
        a.rub,
        a.page,
        a.ruku,
        a.manzil,
        a.sajdah,
        primary,
      ]),
    ),
  );
  const textRows: unknown[][] = [];
  const searchRows: unknown[][] = [];
  d.ayahs.forEach((a, i) => {
    textRows.push([i + 1, "uthmani", a.textUthmani], [i + 1, "simple", a.textSimple]);
    searchRows.push([i + 1, "simple", normalizeArabic(a.textSimple)]);
    for (const t of d.translations) {
      const text = t.verses[a.key];
      if (!text) throw new Error(`translation ${t.id} missing ${a.key}`);
      textRows.push([i + 1, t.id, text]);
      searchRows.push([i + 1, t.id, normalizeArabic(text)]);
    }
  });
  stmts.push(...insertRows("ayah_texts", ["ayah_id", "edition_id", "text"], textRows));
  stmts.push(...insertRows("ayah_search", ["ayah_id", "edition_id", "content"], searchRows));
  // Activate each edition with its checksum; from here its text is immutable (migration 0005).
  for (const e of d.manifest.editions)
    stmts.push(
      `UPDATE quran_editions SET text_checksum = ${sqlLiteral(textChecksum(editionTexts(d, e.id)))}, status = 'active' WHERE id = ${sqlLiteral(e.id)};`,
    );
  // Stable identities in the knowledge core.
  stmts.push(
    ...insertRows(
      "entities",
      ["id", "kind", "label_ar", "label_en"],
      [
        ...d.surahs.map((x) => [
          ids.surah(x.number),
          "surah",
          `سورة ${x.nameArabic}`,
          `Surah ${x.nameSimple}`,
        ]),
        ...d.manifest.editions.map((e) => [
          ids.quranEdition(e.id, e.version),
          "quran-edition",
          EDITION_LABELS[e.id]?.ar ?? e.id,
          EDITION_LABELS[e.id]?.en ?? e.id,
        ]),
      ],
    ),
    ...insertRows(
      "entities",
      ["id", "kind", "label_ar", "label_en"],
      d.ayahs.map((a) => {
        const s = d.surahs[a.surah - 1];
        return [
          ids.ayah(a.surah, a.ayah),
          "ayah",
          `${s?.nameArabic ?? a.surah} ${a.ayah}`,
          `${s?.nameSimple ?? a.surah} ${a.ayah}`,
        ];
      }),
      500,
    ),
    ...insertRows(
      "entity_references",
      ["entity_id", "claim", "source_id", "role", "note"],
      d.manifest.editions.map((e) => [
        ids.quranEdition(e.id, e.version),
        "text",
        e.sourceId,
        "primary",
        `edition ${e.id} v${e.version}`,
      ]),
    ),
  );
  // Review 2026-12: every edition is also a quran_text content item, "imported". Production
  // shows an edition only once this item is published, which the database allows only with an
  // editorial AND a scholarly approval (migration 0008). An owner's import or licence approval
  // therefore never puts Quran text in front of readers on its own.
  for (const e of d.manifest.editions) {
    const eid = ids.quranEdition(e.id, e.version);
    const fields = JSON.stringify({
      edition: `${e.id}@${e.version}`,
      dataset_checksum: textChecksum(editionTexts(d, e.id)),
      source: e.sourceId,
      script: e.script ?? null,
      orthography: e.orthography ?? null,
    });
    stmts.push(
      `INSERT INTO content_items (entity_id, type, slug, language, nature, author_id, status, current_version) VALUES (${sqlLiteral(eid)}, 'quran_text', ${sqlLiteral(`${e.id}-v${e.version}`)}, ${sqlLiteral(e.language)}, 'verified_reference', 'import:quran', 'imported', 1);`,
      `INSERT INTO content_versions (content_item_id, version, title, body, fields, author_id, actor_type) VALUES ((SELECT id FROM content_items WHERE entity_id = ${sqlLiteral(eid)}), 1, ${sqlLiteral(EDITION_LABELS[e.id]?.en ?? e.id)}, ${sqlLiteral(`Edition ${e.id} version ${e.version}, imported from ${e.sourceId}. Awaiting editorial and scholarly review.`)}, ${sqlLiteral(fields)}, 'import:quran', 'automated_check');`,
    );
  }
  // Names for suggestions (Arabic, transliteration and English forms), normalized copies only.
  stmts.push(
    ...insertRows(
      "name_search",
      ["entity_id", "kind", "name"],
      d.surahs.flatMap((x) =>
        [...new Set([x.nameArabic, x.nameSimple, x.nameComplex].map(normalizeName))].map((n) => [
          ids.surah(x.number),
          "surah",
          n,
        ]),
      ),
    ),
  );
  stmts.push(
    ...insertRows(
      "import_runs",
      ["dataset", "manifest_sha", "generated_at", "records", "status", "source_id", "approved_by"],
      [
        [
          "quran",
          d.manifestSha,
          d.manifest.generatedAt,
          d.ayahs.length,
          "applied",
          primary,
          d.manifest.approvedBy ?? null,
        ],
      ],
    ),
  );
  return stmts;
}

export interface RecitersSeedInput {
  approvedBy?: string | null;
  sources: Source[];
  manifestSha: string;
  generatedAt: string;
  reciters: SeedReciter[];
  riwayat: SeedNamed[];
  moshafTypes: SeedNamed[];
}

export function recitersSeed(d: RecitersSeedInput): string[] {
  const src = d.sources[0]?.id;
  if (!src) throw new Error("reciters dataset has no source");
  const stmts: string[] = [];
  stmts.push(...insertRows("sources", SOURCE_COLUMNS, sourceRows(d.sources)));
  stmts.push(
    ...insertRows(
      "riwayat",
      ["id", "name_ar", "name_en", "source_id"],
      d.riwayat.map((r) => [r.id, r.nameAr, r.nameEn, src]),
    ),
  );
  stmts.push(
    ...insertRows(
      "moshaf_types",
      ["id", "name_ar", "name_en", "source_id"],
      d.moshafTypes.map((r) => [r.id, r.nameAr, r.nameEn, src]),
    ),
  );
  stmts.push(
    ...insertRows(
      "reciters",
      ["id", "name_ar", "name_en", "search_name", "source_id"],
      d.reciters.map((r) => [
        r.id,
        r.nameAr,
        r.nameEn,
        normalizeArabic(`${r.nameAr} ${r.nameEn ?? ""}`),
        src,
      ]),
    ),
  );
  const typeIds = new Set(d.moshafTypes.map((m) => m.id));
  const recs = d.reciters.flatMap((r) => r.recitations.map((m) => ({ ...m, reciterId: r.id })));
  stmts.push(
    ...insertRows(
      "recitations",
      [
        "id",
        "reciter_id",
        "riwayah_id",
        "moshaf_type_id",
        "name_ar",
        "name_en",
        "server_url",
        "surah_count",
        "source_id",
      ],
      recs.map((m) => [
        m.id,
        m.reciterId,
        m.riwayahId,
        typeIds.has(m.moshafTypeId) ? m.moshafTypeId : null,
        m.nameAr,
        m.nameEn,
        m.server,
        m.surahs.length,
        src,
      ]),
    ),
  );
  stmts.push(
    ...insertRows(
      "recitation_surahs",
      ["recitation_id", "surah"],
      recs.flatMap((m) => m.surahs.map((s) => [m.id, s])),
      500,
    ),
  );
  stmts.push(
    ...insertRows(
      "entities",
      ["id", "kind", "label_ar", "label_en"],
      [
        ...d.riwayat.map((r) => [ids.riwayah("mp3quran", r.id), "riwayah", r.nameAr, r.nameEn]),
        ...d.reciters.map((r) => [ids.reciter("mp3quran", r.id), "reciter", r.nameAr, r.nameEn]),
        ...recs.map((m) => [ids.recitation("mp3quran", m.id), "recitation", m.nameAr, m.nameEn]),
      ],
    ),
  );
  stmts.push(
    ...insertRows(
      "name_search",
      ["entity_id", "kind", "name"],
      d.reciters.flatMap((r) =>
        [...new Set([r.nameAr, r.nameEn].filter((x): x is string => Boolean(x)).map(normalizeName))].map(
          (n) => [ids.reciter("mp3quran", r.id), "reciter", n],
        ),
      ),
    ),
  );
  stmts.push(
    ...insertRows(
      "import_runs",
      ["dataset", "manifest_sha", "generated_at", "records", "status", "source_id", "approved_by"],
      [["reciters", d.manifestSha, d.generatedAt, d.reciters.length, "applied", src, d.approvedBy ?? null]],
    ),
  );
  return stmts;
}

/** Split statements into files no larger than `maxBytes` (D1 remote imports have size limits). */
export function chunkStatements(stmts: string[], maxBytes = 900_000): string[] {
  const files: string[] = [];
  let current = "";
  for (const s of stmts) {
    if (current && Buffer.byteLength(current) + Buffer.byteLength(s) > maxBytes) {
      files.push(current);
      current = "";
    }
    current += `${s}\n`;
  }
  if (current) files.push(current);
  return files;
}
