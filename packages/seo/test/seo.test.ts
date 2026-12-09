import { describe, expect, it } from "vitest";
import {
  alternates,
  breadcrumbJsonLd,
  jsonLdScript,
  localizedUrl,
  organizationJsonLd,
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
