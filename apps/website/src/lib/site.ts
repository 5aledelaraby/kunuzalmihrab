import { LOCALES, isLocale, type Locale } from "@mihrab/i18n";
import { manifest, recitersManifest } from "./data";

/** Build environment. Production builds show only content whose licence is verified. */
export const ENVIRONMENT = (process.env.MIHRAB_ENV ?? "development") as
  "development" | "staging" | "production";
export const ALLOW_UNVERIFIED =
  ENVIRONMENT !== "production" && process.env.MIHRAB_ALLOW_UNVERIFIED !== "false";
export const SITE_URL: string = import.meta.env.SITE ?? "http://localhost:4321";
export const API_URL: string =
  process.env.PUBLIC_API_URL ?? import.meta.env.PUBLIC_API_URL ?? "http://localhost:8787";

const statusOf = (id: string) =>
  [...manifest.sources, ...recitersManifest.sources].find((s) => s.id === id)?.licenseStatus ?? "unknown";

const displayable = (id: string) => {
  const st = statusOf(id);
  return st === "verified" || (st === "pending" && ALLOW_UNVERIFIED);
};

/**
 * Review 2026-12: a production build shows a Quran edition only if the production API lists
 * it, i.e. its licence is verified AND it was published after editorial and scholarly review
 * (enforced in the database). An owner's import or licence approval alone is not enough.
 * Fails closed: no answer from the API means no Quran text in the build.
 */
async function reviewedEditions(): Promise<ReadonlySet<string> | "all"> {
  if (ENVIRONMENT !== "production") return "all";
  try {
    const res = await fetch(`${API_URL}/v1/quran/editions`);
    if (!res.ok) return new Set();
    const body = (await res.json()) as { data?: { id?: unknown }[] };
    return new Set((body.data ?? []).map((e) => String(e.id)));
  } catch {
    return new Set();
  }
}
const reviewed = await reviewedEditions();
const passedReview = (editionId: string | undefined) =>
  reviewed === "all" || (editionId !== undefined && reviewed.has(editionId));

const uthmani = manifest.editions.find((e) => e.id === "uthmani");
const translationEdition = manifest.editions.find((e) => e.kind === "translation");

/** Licence and review gates, mirroring the API's policy (packages/content isDisplayable). */
export const policy = {
  quranText: displayable(uthmani?.sourceId ?? "") && passedReview(uthmani?.id),
  translation: displayable(translationEdition?.sourceId ?? "") && passedReview(translationEdition?.id),
  reciters: displayable(recitersManifest.sources[0]?.id ?? ""),
  /** Search covers Quran text, translation and names; offered only when that text may be shown. */
  get search() {
    return this.quranText || this.translation;
  },
  /** True when the page shows anything whose licence is not verified yet. */
  includesPending:
    [...manifest.sources, ...recitersManifest.sources].some((s) => s.licenseStatus !== "verified") &&
    ALLOW_UNVERIFIED,
};

export const localePaths = () => LOCALES.map((locale) => ({ params: { locale } }));

export function assertLocale(value: string | undefined): Locale {
  if (!isLocale(value)) throw new Error(`Unknown locale ${value}`);
  return value;
}

/** Locale-prefixed internal link. */
export const href = (locale: Locale, path = "") => `/${locale}${path}`;
