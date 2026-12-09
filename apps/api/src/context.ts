import { API_VERSION } from "@mihrab/contracts";
import type {
  D1QuranSearch,
  KnowledgeRepository,
  QuranRepository,
  ReciterRepository,
  SqlDatabase,
} from "@mihrab/database";
import type { AppConfig } from "./config";

export interface RateLimiter {
  limit(opts: { key: string }): Promise<{ success: boolean }>;
}

export interface AppDeps {
  db: SqlDatabase;
  config: AppConfig;
  rateLimiter?: RateLimiter;
}

export interface Services {
  config: AppConfig;
  db: SqlDatabase;
  quran: QuranRepository;
  reciters: ReciterRepository;
  search: D1QuranSearch;
  knowledge: KnowledgeRepository;
}

export type AppEnv = { Variables: { requestId: string; services: Services } };

/** Offset of the next page, or null when this is the last page. */
export const nextOffset = (total: number, offset: number, limit: number) =>
  offset + limit < total ? offset + limit : null;

export const meta = (config: AppConfig) => ({
  apiVersion: API_VERSION,
  licenseMode: config.allowUnverified ? ("includes_pending" as const) : ("verified_only" as const),
});

/** Cache policies. Quran data is stable; directory data changes on import; search is short-lived. */
export const CACHE = {
  stable: "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
  directory: "public, max-age=600, s-maxage=3600",
  search: "public, max-age=60, s-maxage=300",
  none: "no-store",
} as const;
