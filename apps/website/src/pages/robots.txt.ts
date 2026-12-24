import { openRobotsTxt, robotsTxt } from "@mihrab/seo";
import type { APIRoute } from "astro";
import { ENVIRONMENT, SITE_URL } from "../lib/site";

/*
 * Indexing is allowed only for production builds. Search engines and AI assistants are welcome on
 * every page; only the site's helper addresses (API proxies and audio helpers, which answer data,
 * not pages) are kept out so crawls spend their time on the pages themselves.
 */
const HELPERS = ["/v1/", "/qf/", "/qf-audio/", "/offline-audio/", "/audio-timing/"];
/**
 * The verses' translations (and the translators' names, /qf/resources/) are read after the page opens (scripts/qcom-reader.ts).
 * With /qf/ closed, Google saw the surah pages of 17 languages with no word of the translation in
 * them. The engines that run scripts may read that folder; the answers themselves are not indexed
 * (X-Robots-Tag, apps/api/src/qf-proxy.ts).
 */
const RENDERERS = ["Googlebot", "Bingbot", "Applebot", "YandexBot"];
const NEEDED = ["/qf/verses/by_chapter/", "/qf/resources/"];
/** Single addresses, not folders: they start like the Turkish and Thai pages (/tr, /th). */
const HELPER_FILES = ["/t", "/recite"];
const BOTS = [
  "Googlebot",
  "Bingbot",
  "Applebot",
  "DuckDuckBot",
  "YandexBot",
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "Meta-ExternalAgent",
  "CCBot",
];

export const GET: APIRoute = () => {
  const site = SITE_URL.replace(/\/$/, "");
  const body =
    ENVIRONMENT === "production"
      ? openRobotsTxt(site, {
          intro: [
            "كنوز المحراب — Kunuz Al Mihrab: the Holy Quran with tafsir, recitations and topics.",
            "Search engines and AI assistants are welcome. A map of the site for AI assistants:",
            `${site}/llms.txt (short) and ${site}/llms-full.txt (every surah, juz and topic).`,
          ],
          bots: BOTS,
          prefixes: HELPERS,
          exact: HELPER_FILES,
          renderers: RENDERERS,
          needed: NEEDED,
          sitemap: "/sitemap-index.xml",
        })
      : robotsTxt(SITE_URL, { allowIndexing: false, sitemap: "/sitemap-index.xml" });
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
};
