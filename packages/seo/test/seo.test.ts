import { describe, expect, it } from "vitest";
import {
  alternates,
  breadcrumbJsonLd,
  jsonLdScript,
  localizedUrl,
  organizationJsonLd,
  openRobotsTxt,
  webPageJsonLd,
  robotsTxt,
  sitemapIndexXml,
  sitemapXml,
} from "../src";

describe("urls", () => {
  it("builds localized canonical urls", () => {
    expect(localizedUrl("https://mihrab.example/", "ar", "/quran/2")).toBe(
      "https://mihrab.example/ar/quran/2",
    );
    expect(localizedUrl("https://mihrab.example", "en", "")).toBe("https://mihrab.example/en");
    expect(localizedUrl("https://mihrab.example///", "en", "")).toBe("https://mihrab.example/en");
    const start = performance.now();
    localizedUrl(`${"/".repeat(100_000)}x`, "ar", "");
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it("adds every locale and x-default as alternates", () => {
    expect(alternates("https://s", ["ar", "en"], "/quran", "ar")).toEqual([
      { hreflang: "ar", href: "https://s/ar/quran" },
      { hreflang: "en", href: "https://s/en/quran" },
      { hreflang: "x-default", href: "https://s/ar/quran" },
    ]);
  });
});

describe("structured data", () => {
  it("numbers breadcrumb positions", () => {
    const b = breadcrumbJsonLd([
      { name: "a", url: "u1" },
      { name: "b", url: "u2" },
    ]);
    expect(b.itemListElement.map((i) => i.position)).toEqual([1, 2]);
  });

  it("cannot break out of a script tag", () => {
    expect(jsonLdScript({ x: "</script><script>alert(1)</script>" })).not.toContain("</script>");
  });
});

describe("sitemaps", () => {
  it("escapes XML and includes hreflang links", () => {
    const xml = sitemapXml([
      { loc: "https://s/ar?a=1&b=2", alternates: [{ hreflang: "en", href: "https://s/en" }] },
    ]);
    expect(xml).toContain("https://s/ar?a=1&amp;b=2");
    expect(xml).toContain('hreflang="en"');
  });

  it("refuses oversize sitemaps", () => {
    expect(() => sitemapXml(Array.from({ length: 50_001 }, (_, i) => ({ loc: `https://s/${i}` })))).toThrow(
      RangeError,
    );
  });

  it("builds a sitemap index", () => {
    expect(sitemapIndexXml([{ loc: "https://s/sitemap-quran.xml" }])).toContain("<sitemapindex");
  });

  it("blocks indexing outside production", () => {
    expect(robotsTxt("https://s", { allowIndexing: false, sitemap: "/sitemap-index.xml" })).toContain(
      "Disallow: /",
    );
    expect(robotsTxt("https://s", { allowIndexing: true, sitemap: "/sitemap-index.xml" })).toContain(
      "Sitemap: https://s/sitemap-index.xml",
    );
  });
});

describe("organization and page schemas", () => {
  it("describes the publisher and links each page to its site", () => {
    expect(
      organizationJsonLd({
        url: "https://kunuzalmihrab.com",
        name: "كنوز المحراب",
        alternateName: "Kunuz Al Mihrab",
        logo: "https://kunuzalmihrab.com/icon-512.png",
      }),
    ).toMatchObject({ "@type": "Organization", name: "كنوز المحراب", alternateName: "Kunuz Al Mihrab" });
    expect(
      webPageJsonLd({
        url: "https://kunuzalmihrab.com/ar/sources",
        name: "المصادر",
        description: "d",
        inLanguage: "ar",
        site: "https://kunuzalmihrab.com/ar",
      }),
    ).toMatchObject({
      "@type": "WebPage",
      isPartOf: { "@type": "WebSite", url: "https://kunuzalmihrab.com/ar" },
    });
  });
});

describe("robots.txt of the live site", () => {
  const body = openRobotsTxt("https://s/", {
    intro: ["hello"],
    bots: ["Googlebot"],
    prefixes: ["/v1/", "/qf/"],
    exact: ["/t", "/recite"],
    sitemap: "/sitemap-index.xml",
  });
  /** The rules of the "*" group, matched as RFC 9309 says: a prefix, or the whole address with "$". */
  const blocked = (path: string) =>
    body
      .slice(body.indexOf("User-agent: *"))
      .split("\n")
      .filter((l) => l.startsWith("Disallow: "))
      .map((l) => l.slice("Disallow: ".length))
      .some((r) => (r.endsWith("$") ? path === r.slice(0, -1) : path.startsWith(r)));

  it("leaves the pages of every language open", () => {
    for (const l of "ar en fr id it nl pt ru sq th tr ur zh ms es sw vi bn fa".split(" "))
      for (const p of [`/${l}`, `/${l}/quran/1`, `/${l}/reciters`]) expect(blocked(p), p).toBe(false);
  });

  it("closes the helper addresses only", () => {
    expect(["/v1/search", "/qf/chapters", "/t", "/recite"].map(blocked)).toEqual([true, true, true, true]);
    expect(body).toContain("User-agent: Googlebot\nAllow: /\n");
    expect(body).toContain("Sitemap: https://s/sitemap-index.xml\n");
  });

  it("lets the engines that run scripts read what the page shows", () => {
    const txt = openRobotsTxt("https://s", {
      bots: ["Googlebot", "GPTBot"],
      prefixes: ["/qf/"],
      exact: [],
      renderers: ["Googlebot"],
      needed: ["/qf/verses/"],
      sitemap: "/s.xml",
    });
    expect(txt).toContain("User-agent: Googlebot\nAllow: /\nAllow: /qf/verses/\nDisallow: /qf/\n");
    expect(txt).toContain("User-agent: GPTBot\nAllow: /\nDisallow: /qf/\n");
  });

  it("refuses a prefix that would also block longer addresses", () => {
    expect(() =>
      openRobotsTxt("https://s", { bots: [], prefixes: ["/t"], exact: [], sitemap: "/s.xml" }),
    ).toThrow(/longer addresses/);
  });
});
