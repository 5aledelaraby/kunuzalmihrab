import { sitemapIndexXml } from "@mihrab/seo";
import type { APIRoute } from "astro";
import { SITEMAPS } from "../lib/sitemap";
import { SITE_URL } from "../lib/site";

export const GET: APIRoute = () =>
  new Response(
    sitemapIndexXml(Object.keys(SITEMAPS).map((name) => ({ loc: `${SITE_URL}/sitemap-${name}.xml` }))),
    {
      headers: { "content-type": "application/xml; charset=utf-8" },
    },
  );
