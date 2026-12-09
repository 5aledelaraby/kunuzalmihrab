import { sitemapXml } from "@mihrab/seo";
import type { APIRoute } from "astro";
import { SITEMAPS } from "../lib/sitemap";

export function getStaticPaths() {
  return Object.keys(SITEMAPS).map((name) => ({ params: { name } }));
}

export const GET: APIRoute = ({ params }) => {
  const build = SITEMAPS[params.name as keyof typeof SITEMAPS];
  return new Response(sitemapXml(build()), { headers: { "content-type": "application/xml; charset=utf-8" } });
};
