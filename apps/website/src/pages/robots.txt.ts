import { robotsTxt } from "@mihrab/seo";
import type { APIRoute } from "astro";
import { ENVIRONMENT, SITE_URL } from "../lib/site";

/** Indexing is allowed only for production builds. */
export const GET: APIRoute = () =>
  new Response(
    robotsTxt(SITE_URL, { allowIndexing: ENVIRONMENT === "production", sitemap: "/sitemap-index.xml" }),
    {
      headers: { "content-type": "text/plain; charset=utf-8" },
    },
  );
