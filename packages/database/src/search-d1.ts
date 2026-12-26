import {
  buildFtsQuery,
  normalizeArabic,
  normalizeName,
  similarity,
  trigramQuery,
  type SearchHit,
  type SearchProvider,
  type SearchQuery,
  type SearchResults,
  type Suggestion,
} from "@mihrab/search";
import { correctSurahName } from "@mihrab/quran";
import type { QuranRepository } from "./quran-repository";
import { hiddenByLicence } from "./knowledge-repository";
import { placeholders, type SqlDatabase } from "./sql";

/**
 * Quran search on SQLite FTS5 (Cloudflare D1). Matches against normalized copies in
 * `ayah_search`, then returns the stored, unmodified text for display.
 * Only editions allowed by the licence policy are searched.
 */
export class D1QuranSearch implements SearchProvider {
  readonly name = "d1-fts5";

  constructor(
    private readonly db: SqlDatabase,
    private readonly quran: QuranRepository,
  ) {}

  async search(query: SearchQuery): Promise<SearchResults> {
    const started = Date.now();
    const empty: SearchResults = { query, total: 0, hits: [], tookMs: 0 };
    const match = buildFtsQuery(query.q, query.mode);
    if (!match) return empty;

    const editions = await this.quran.displayableEditions();
    const searchable = editions.filter((e) => e.id === "simple" || e.kind === "translation");
    if (searchable.length === 0) return empty;
    const displayArabic =
      editions.find((e) => e.id === "uthmani") ?? editions.find((e) => e.kind === "script");

    const surahClause = query.surah ? "AND a.surah = ?" : "";
    const baseParams = [match, ...searchable.map((e) => e.id), ...(query.surah ? [query.surah] : [])];
    const from = `FROM ayah_search JOIN ayahs a ON a.id = ayah_search.ayah_id
      WHERE ayah_search MATCH ? AND ayah_search.edition_id IN (${placeholders(searchable.length)}) ${surahClause}`;

    const total = await this.db
      .prepare(`SELECT COUNT(*) AS n ${from}`)
      .bind(...baseParams)
      .first<{ n: number }>();
    const { results } = await this.db
      .prepare(
        `SELECT a.id, a.surah, a.ayah, ayah_search.edition_id AS editionId, bm25(ayah_search) AS score
         ${from} ORDER BY ${query.sort === "mushaf" ? "a.id, score" : "score, a.id"} LIMIT ? OFFSET ?`,
      )
      .bind(...baseParams, query.limit, query.offset)
      .all<{ id: number; surah: number; ayah: number; editionId: string; score: number }>();
    const facets = query.facets ? await this.facets(from, baseParams) : undefined;
    if (results.length === 0)
      return { ...empty, total: total?.n ?? 0, tookMs: Date.now() - started, ...(facets ? { facets } : {}) };

    const ids = [...new Set(results.map((r) => r.id))];
    const textEditions = [
      displayArabic?.id,
      ...searchable.filter((e) => e.kind === "translation").map((e) => e.id),
    ].filter((x): x is string => Boolean(x));
    const texts = await this.db
      .prepare(
        `SELECT ayah_id AS id, edition_id AS editionId, text FROM ayah_texts
         WHERE ayah_id IN (${placeholders(ids.length)}) AND edition_id IN (${placeholders(textEditions.length)})`,
      )
      .bind(...ids, ...textEditions)
      .all<{ id: number; editionId: string; text: string }>();
    const textOf = (id: number, edition?: string) =>
      texts.results.find((t) => t.id === id && t.editionId === edition)?.text;

    const hits: SearchHit[] = results.map((r) => {
      const isTranslation = r.editionId !== "simple";
      return {
        scope: "quran",
        id: `${r.surah}:${r.ayah}`,
        text: textOf(r.id, displayArabic?.id) ?? "",
        ...(isTranslation ? { secondary: textOf(r.id, r.editionId) ?? "" } : {}),
        matched: isTranslation ? "translation" : "arabic",
        score: r.score,
      };
    });
    return {
      query,
      total: total?.n ?? hits.length,
      hits,
      tookMs: Date.now() - started,
      ...(facets ? { facets } : {}),
    };
  }

  private async facets(from: string, params: unknown[]) {
    const count = async (col: "surah" | "juz") =>
      (
        await this.db
          .prepare(
            `SELECT a.${col} AS value, COUNT(DISTINCT a.id) AS count ${from} GROUP BY a.${col} ORDER BY count DESC, value LIMIT 30`,
          )
          .bind(...params)
          .all<{ value: number; count: number }>()
      ).results;
    return { surah: await count("surah"), juz: await count("juz") };
  }
}

/**
 * Name suggestions over surahs and reciters: trigram candidates from FTS5, ranked by
 * trigram similarity, so typos and transliteration variants still match.
 */
export async function suggestNames(
  db: SqlDatabase,
  q: string,
  opts: { kinds?: string[]; limit: number; minScore?: number; allowUnverified?: boolean },
): Promise<Suggestion[]> {
  const norm = normalizeName(q);
  const match = trigramQuery(norm);
  if (!match) return [];
  const kindClause = opts.kinds?.length ? `AND kind IN (${placeholders(opts.kinds.length)})` : "";
  const { results } = await db
    .prepare(
      `SELECT entity_id AS entityId, kind, name FROM name_search WHERE name_search MATCH ? ${kindClause} ORDER BY bm25(name_search) LIMIT 300`,
    )
    .bind(match, ...(opts.kinds ?? []))
    .all<{ entityId: string; kind: string; name: string }>();
  const best = new Map<string, Suggestion>();
  for (const r of results) {
    const score = Math.max(similarity(norm, r.name), r.name.includes(norm) ? 0.9 : 0);
    const prev = best.get(r.entityId);
    if (!prev || score > prev.score)
      best.set(r.entityId, {
        entityId: r.entityId,
        kind: r.kind,
        name: r.name,
        score: Math.round(score * 1000) / 1000,
      });
  }
  const ranked = [...best.values()]
    .filter((x) => x.score >= (opts.minScore ?? 0.35))
    .sort((a, b) => b.score - a.score || a.entityId.localeCompare(b.entityId));
  // Secure by default: names from sources without a verified licence are withheld.
  const hidden = opts.allowUnverified
    ? new Set<string>()
    : await hiddenByLicence(
        db,
        ranked.map((r) => r.entityId),
      );
  // Return display labels, not normalized index strings.
  const top = ranked.filter((r) => !hidden.has(r.entityId)).slice(0, opts.limit);
  if (top.length === 0) return [];
  const labels = await db
    .prepare(
      `SELECT id, COALESCE(label_ar, label_en) AS ar, label_en AS en FROM entities WHERE id IN (${placeholders(top.length)})`,
    )
    .bind(...top.map((t) => t.entityId))
    .all<{ id: string; ar: string | null; en: string | null }>();
  const byId = new Map(labels.results.map((l) => [l.id, l]));
  return top.map((t) => ({
    ...t,
    name: correctSurahName(
      t.kind === "surah" ? Number(t.entityId.split(":")[1]) : 0,
      [byId.get(t.entityId)?.ar, byId.get(t.entityId)?.en].filter(Boolean).join(" — ") || t.name,
    ),
  }));
}

/** Aggregated, anonymous search statistics (no user data). */
export async function recordSearch(
  db: SqlDatabase,
  scope: string,
  query: string,
  zeroResults: boolean,
): Promise<void> {
  const q = normalizeArabic(query).slice(0, 100);
  if (!q) return;
  await db
    .prepare(
      `INSERT INTO search_stats (day, scope, query, searches, zero_results) VALUES (date('now'), ?, ?, 1, ?)
       ON CONFLICT (day, scope, query) DO UPDATE SET searches = searches + 1, zero_results = zero_results + excluded.zero_results`,
    )
    .bind(scope, q, zeroResults ? 1 : 0)
    .run();
}
