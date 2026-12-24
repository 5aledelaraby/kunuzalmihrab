/**
 * SEO helpers: canonical URLs, hreflang alternates, structured data and sitemaps.
 * Pure functions so the website (static) and API (dynamic) share one implementation.
 */
export interface Alternate {
  hreflang: string;
  href: string;
}

/** Drop trailing slashes. A plain loop: the regex /\/+$/ is quadratic on long runs of "/". */
const trimSlash = (s: string) => {
  let end = s.length;
  while (end > 0 && s[end - 1] === "/") end--;
  return s.slice(0, end);
};

/** Path without locale prefix, e.g. "/quran/2" → "https://site/ar/quran/2". "" means the locale home. */
export function localizedUrl(site: string, locale: string, path: string): string {
  const p = path === "" || path === "/" ? "" : path.startsWith("/") ? path : `/${path}`;
  return `${trimSlash(site)}/${locale}${p}`;
}

export function alternates(
  site: string,
  locales: readonly string[],
  path: string,
  xDefault: string,
): Alternate[] {
  return [
    ...locales.map((l) => ({ hreflang: l, href: localizedUrl(site, l, path) })),
    { hreflang: "x-default", href: localizedUrl(site, xDefault, path) },
  ];
}

export interface Crumb {
  name: string;
  url: string;
}

export function breadcrumbJsonLd(items: Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: c.url,
    })),
  };
}

export function websiteJsonLd(opts: {
  url: string;
  name: string;
  alternateName?: string | string[];
  inLanguage: string;
  searchUrlTemplate?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    url: opts.url,
    name: opts.name,
    ...(opts.alternateName ? { alternateName: opts.alternateName } : {}),
    inLanguage: opts.inLanguage,
    ...(opts.searchUrlTemplate
      ? {
          potentialAction: {
            "@type": "SearchAction",
            target: opts.searchUrlTemplate,
            "query-input": "required name=q",
          },
        }
      : {}),
  };
}

/** The publisher behind the site: schema.org Organization. */
export function organizationJsonLd(opts: {
  url: string;
  name: string;
  alternateName?: string;
  logo: string;
  /** The organization's own pages elsewhere (social profiles). */
  sameAs?: string[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    url: opts.url,
    name: opts.name,
    ...(opts.alternateName ? { alternateName: opts.alternateName } : {}),
    logo: opts.logo,
    ...(opts.sameAs?.length ? { sameAs: opts.sameAs } : {}),
  };
}

/** Any page: schema.org WebPage, linked to the WebSite it belongs to. */
export function webPageJsonLd(opts: {
  url: string;
  name: string;
  description: string;
  inLanguage: string;
  site: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    url: opts.url,
    name: opts.name,
    description: opts.description,
    inLanguage: opts.inLanguage,
    isPartOf: { "@type": "WebSite", url: opts.site },
  };
}

/** A surah page: schema.org Chapter of the Quran (a Book). */
export function surahJsonLd(opts: {
  url: string;
  name: string;
  alternateName: string;
  position: number;
  inLanguage: string;
  quranUrl: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Chapter",
    url: opts.url,
    name: opts.name,
    alternateName: opts.alternateName,
    position: opts.position,
    inLanguage: opts.inLanguage,
    isPartOf: { "@type": "Book", name: "القرآن الكريم", alternateName: "The Holy Quran", url: opts.quranUrl },
  };
}

export function personJsonLd(opts: {
  url: string;
  name: string;
  alternateName?: string | null;
  jobTitle: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    url: opts.url,
    name: opts.name,
    ...(opts.alternateName ? { alternateName: opts.alternateName } : {}),
    jobTitle: opts.jobTitle,
  };
}

/** Serialize JSON-LD safely for a <script> tag (prevents "</script>" breaking out). */
export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}

const xmlEscape = (s: string) =>
  s.replace(
    /[<>&'"]/g,
    (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c] as string,
  );

export interface SitemapUrl {
  loc: string;
  lastmod?: string;
  alternates?: Alternate[];
}

export const SITEMAP_MAX_URLS = 50_000;

export function sitemapXml(urls: SitemapUrl[]): string {
  if (urls.length > SITEMAP_MAX_URLS)
    throw new RangeError(`A sitemap may hold at most ${SITEMAP_MAX_URLS} URLs; split it.`);
  const body = urls
    .map((u) => {
      const alts = (u.alternates ?? [])
        .map(
          (a) =>
            `<xhtml:link rel="alternate" hreflang="${xmlEscape(a.hreflang)}" href="${xmlEscape(a.href)}"/>`,
        )
        .join("");
      return `<url><loc>${xmlEscape(u.loc)}</loc>${u.lastmod ? `<lastmod>${xmlEscape(u.lastmod)}</lastmod>` : ""}${alts}</url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${body}\n</urlset>\n`;
}

export function sitemapIndexXml(sitemaps: { loc: string; lastmod?: string }[]): string {
  const body = sitemaps
    .map(
      (s) =>
        `<sitemap><loc>${xmlEscape(s.loc)}</loc>${s.lastmod ? `<lastmod>${xmlEscape(s.lastmod)}</lastmod>` : ""}</sitemap>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</sitemapindex>\n`;
}

export function robotsTxt(site: string, opts: { allowIndexing: boolean; sitemap: string }): string {
  return opts.allowIndexing
    ? `User-agent: *\nAllow: /\n\nSitemap: ${trimSlash(site)}${opts.sitemap}\n`
    : `User-agent: *\nDisallow: /\n`;
}

/**
 * robots.txt of the live site: every crawler may read every page, and only the helper addresses
 * (which answer data, not pages) are left out.
 *
 * A rule is a prefix: "Disallow: /t" also shuts "/tr" and "/th", which kept every Turkish and Thai
 * page away from search engines from 11 to 25 December 2026. `prefixes` must therefore end with
 * "/"; an address that is one single file goes in `exact` and is written with "$" (end of address,
 * RFC 9309).
 *
 * `renderers` are the search engines that run a page's scripts before they index it, and `needed`
 * the helper folders whose answers are part of what the reader sees. A closed folder is missing
 * from the page they index, so they (and only they) may fetch it: the longer rule wins.
 */
export function openRobotsTxt(
  site: string,
  opts: {
    intro?: string[];
    bots: string[];
    prefixes: string[];
    exact: string[];
    renderers?: string[];
    needed?: string[];
    sitemap: string;
  },
): string {
  const open = [...opts.prefixes, ...(opts.needed ?? [])].find((p) => !p.endsWith("/"));
  if (open !== undefined) throw new Error(`robots.txt: "${open}" would also block longer addresses`);
  const allow = (bot: string) =>
    ["/", ...(opts.renderers?.includes(bot) ? (opts.needed ?? []) : [])].map((p) => `Allow: ${p}`);
  const rules = [...opts.prefixes, ...opts.exact.map((p) => `${p}$`)].map((p) => `Disallow: ${p}`);
  return [
    ...(opts.intro?.length ? [...opts.intro.map((l) => `# ${l}`), ""] : []),
    ...[...opts.bots, "*"].flatMap((bot) => [`User-agent: ${bot}`, ...allow(bot), ...rules, ""]),
    `Sitemap: ${trimSlash(site)}${opts.sitemap}`,
    "",
  ].join("\n");
}
