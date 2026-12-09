import type { MatchMode } from "./query";

/**
 * Provider-independent search contract. The first implementation is SQLite FTS5 on
 * Cloudflare D1 (packages/database). A dedicated engine can replace it behind this
 * interface when measured scale requires it (see architecture/search-architecture.md).
 */
export const SEARCH_SCOPES = ["quran"] as const;
export type SearchScope = (typeof SEARCH_SCOPES)[number];

export interface SearchQuery {
  q: string;
  scope: SearchScope;
  mode: MatchMode;
  limit: number;
  offset: number;
  /** Restrict Quran results to one surah. */
  surah?: number;
  /** "relevance" (bm25, default) or "mushaf" order. */
  sort?: "relevance" | "mushaf";
  /** Compute facet counts (by surah and juz). */
  facets?: boolean;
}

export interface FacetValue {
  value: number;
  count: number;
}

export interface SearchHit {
  scope: SearchScope;
  /** Stable id within the scope, e.g. "2:255". */
  id: string;
  /** Display text exactly as stored (never the normalized index form). */
  text: string;
  /** Secondary text (e.g. translation) when it matched. */
  secondary?: string;
  /** Which field matched. */
  matched: "arabic" | "translation";
  score: number;
}

export interface SearchResults {
  query: SearchQuery;
  total: number;
  hits: SearchHit[];
  tookMs: number;
  facets?: { surah: FacetValue[]; juz: FacetValue[] };
}

export interface Suggestion {
  entityId: string;
  kind: string;
  name: string;
  /** Trigram similarity 0..1 to the query. */
  score: number;
}

export interface SearchProvider {
  readonly name: string;
  search(query: SearchQuery): Promise<SearchResults>;
}
