import { FULL_LOCALES, LOCALES, isLocale, type Locale } from "@mihrab/i18n";
import { manifest, recitersManifest } from "./data";
import { mayDisplay, registerWarnings } from "./licence";
import { MORE_TOPICS } from "./topics-more";

/** Build environment. What each one shows of sources without a verified licence: docs/licence-gate.md. */
export const ENVIRONMENT = (process.env.MIHRAB_ENV ?? "development") as
  "development" | "staging" | "production";
/**
 * The licence gate is switched off in production (owner decision 2026-12-09): with this true, the site
 * shows sources whose licence is still pending, without scholarly review. Set to true by
 * tools/deploy/cloudflare-build.sh (every merge to main) and .github/workflows/deploy-production.yml.
 * Without it production would show verified sources only. The whole picture: docs/licence-gate.md.
 */
export const PUBLISH_PENDING = ENVIRONMENT === "production" && process.env.MIHRAB_PUBLISH_PENDING === "true";
export const ALLOW_UNVERIFIED =
  (ENVIRONMENT !== "production" || PUBLISH_PENDING) && process.env.MIHRAB_ALLOW_UNVERIFIED !== "false";
/**
 * Cloudflare Web Analytics is on for this domain with automatic installation: Cloudflare adds its
 * beacon to every page itself (no cookies). Owner approved 2026-12-19; the privacy page says so.
 */
export const WEB_ANALYTICS_ON: boolean = ENVIRONMENT === "production";
export const SITE_URL: string = import.meta.env.SITE ?? "http://localhost:4321";
export const API_URL: string =
  process.env.PUBLIC_API_URL ?? import.meta.env.PUBLIC_API_URL ?? "http://localhost:8787";
/** What the browser calls: same-origin paths ("/v1/…") when the API is served with the site. */
export const BROWSER_API_URL: string = new URL(API_URL).origin === new URL(SITE_URL).origin ? "" : API_URL;

const statusOf = (id: string) =>
  [...manifest.sources, ...recitersManifest.sources].find((s) => s.id === id)?.licenseStatus ?? "unknown";

const displayable = (id: string) => {
  const st = statusOf(id);
  return st === "verified" || (st === "pending" && ALLOW_UNVERIFIED);
};

/**
 * With the gate on (it is off now, see PUBLISH_PENDING), a production build shows a Quran edition only if the production API lists
 * it, i.e. its licence is verified AND it was published after editorial and scholarly review
 * (enforced in the database). An owner's import or licence approval alone is not enough.
 * Fails closed: no answer from the API means no Quran text in the build.
 */
async function reviewedEditions(): Promise<ReadonlySet<string> | "all"> {
  if (ENVIRONMENT !== "production" || PUBLISH_PENDING) return "all";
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

/**
 * Licence and review gates. Two records have to agree: the source's status in the dataset
 * manifest, and the licence register (data/licence-register.json), which is what a person checked
 * against the published terms. The register wins where it is stricter: a dataset it marks
 * "not_allowed" for display is withheld even while its source is still "pending".
 */
export const policy = {
  quranText: displayable(uthmani?.sourceId ?? "") && mayDisplay("quranText") && passedReview(uthmani?.id),
  translation:
    displayable(translationEdition?.sourceId ?? "") &&
    mayDisplay("translation") &&
    passedReview(translationEdition?.id),
  reciters: displayable(recitersManifest.sources[0]?.id ?? "") && mayDisplay("reciters"),
  /** Search covers Quran text, translation and names; offered only when that text may be shown. */
  get search() {
    return this.quranText || this.translation;
  },
  /** True when the page shows anything whose licence is not verified yet. */
  includesPending:
    [...manifest.sources, ...recitersManifest.sources].some((s) => s.licenseStatus !== "verified") &&
    ALLOW_UNVERIFIED,
  /**
   * The pending-licence banner is for development and the private preview only. It is gated on the
   * build environment itself, not on a switch: no environment variable can make it appear in a
   * production build, so a visitor never sees a warning about the site he is reading.
   */
  get pendingBanner() {
    return ENVIRONMENT !== "production" && this.includesPending;
  },
};

/**
 * The register is the record of what was checked, so its gaps are printed on every build: a
 * licence that was never confirmed shows up in the log instead of living quietly in a data file.
 */
for (const warning of registerWarnings()) console.warn(`licence: ${warning}`);

/** The state of the gate, in the log of every production build (not on any page). */
if (ENVIRONMENT === "production") {
  const pending = [...manifest.sources, ...recitersManifest.sources]
    .filter((s) => s.licenseStatus === "pending")
    .map((s) => s.id);
  console.warn(
    PUBLISH_PENDING
      ? `licence gate: OFF (MIHRAB_PUBLISH_PENDING=true). In use without a verified licence: ${pending.join(", ") || "none"}. See docs/licence-gate.md`
      : `licence gate: ON. Left out until verified: ${pending.join(", ") || "none"}`,
  );
}

/**
 * Owner decision 2026-12-10: the public site shows only what visitors can use. Section statuses,
 * planned sections and internal source details (licence status, notes, cross-checks, review
 * items) appear in development and the private preview, not on kunuzalmihrab.com.
 */
export const PUBLIC_SITE = ENVIRONMENT === "production";

/** Sections to show: everything outside production, only built sections (not "planned") in it. */
export function visibleSections<T extends { status: string; children?: T[] }>(nodes: readonly T[]): T[] {
  if (!PUBLIC_SITE) return [...nodes];
  return nodes
    .filter((n) => n.status !== "planned")
    .map((n) => (n.children ? { ...n, children: visibleSections(n.children) } : n));
}

export const localePaths = () => LOCALES.map((locale) => ({ params: { locale } }));
/** Pages made only in the full languages (Arabic, English): see FULL_LOCALES. */
export const fullLocalePaths = () => FULL_LOCALES.map((locale) => ({ params: { locale } }));
/** Paths that exist only in the full languages (other languages are redirected by the site worker). */
export const FULL_ONLY =
  /^\/(quran\/(page|hizb)(\/|$)|reciters\/|hadith\/|tajweed(\/|$)|stories(\/|$)|duas\/|books\/|library$|encyclopedia(\/|$)|sources$)/;
/** The languages the memorization articles and the guides are written in (lib/articles-i18n.ts). */
export const ARTICLE_LOCALES = [
  "ar",
  "en",
  "id",
  "ur",
  "fa",
  "pt",
  "it",
  "nl",
  "sq",
  "th",
  "sw",
  "vi",
  "zh",
  "tr",
  "fr",
  "bn",
  "ms",
  "es",
  "ru",
] as const satisfies readonly Locale[];
/** The memorization articles and the guides (other languages are redirected by the site worker). */
export const ARTICLE_PATH = /^\/(hifz\/|guides(\/|$))/;
/** The languages a path (such as "/quran/page/5") exists in. */
export const localesFor = (path: string): readonly Locale[] =>
  AR_ONLY.test(path)
    ? ["ar"]
    : FULL_ONLY.test(path) || FULL_TOPICS.has(path)
      ? FULL_LOCALES
      : ARTICLE_PATH.test(path)
        ? ARTICLE_LOCALES
        : LOCALES;
/** Topics made in Arabic and English only (lib/topics-more.ts). */
const FULL_TOPICS = new Set(MORE_TOPICS.map((t) => `/topics/${t.slug}`));
/**
 * Paths made in Arabic only: one page per ayah (pages/[locale]/quran/[surah]/[ayah].astro), the prayer
 * times of Egypt's cities (pages/[locale]/prayer/), the adhkar by occasion (pages/[locale]/adhkar/) and
 * the names of Allah one by one (pages/[locale]/asmaa/).
 */
export const AR_ONLY = /^\/(quran\/\d{1,3}\/\d{1,3}|(prayer|adhkar|asmaa)\/[a-z-]+)$/;

export function assertLocale(value: string | undefined): Locale {
  if (!isLocale(value)) throw new Error(`Unknown locale ${value}`);
  return value;
}

/**
 * A link from a menu to one of the site's sections. Some are in Arabic and English only: the other
 * languages link straight to the English page, where the worker would redirect them anyway.
 */
export const sectionHref = (locale: Locale, path: string) =>
  `/${localesFor(path).includes(locale) ? locale : "en"}${path}`;

/** Folders with no page of their own: one level up from their pages is the section's list. */
const FOLDERS: Record<string, string> = {
  "/quran/page": "/quran",
  "/quran/hizb": "/quran/juz",
  "/reciters/riwayah": "/reciters",
  "/books/subject": "/books",
  "/tajweed/matn": "/tajweed",
};
/** One level up from a path such as "/quran/page/5" (the back button's address). */
export function parentPath(path: string): string {
  const up = path.split("/").slice(0, -1).join("/");
  return FOLDERS[up] ?? up;
}

/** Locale-prefixed internal link. */
export const href = (locale: Locale, path = "") => `/${locale}${path}`;
