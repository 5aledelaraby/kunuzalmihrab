import { t } from "@mihrab/i18n";
import type { APIRoute } from "astro";
import { SITE_URL, policy } from "../lib/site";

/** /llms.txt: a short Markdown map of the site for AI assistants (llmstxt.org). */
export const GET: APIRoute = () => {
  const site = SITE_URL.replace(/\/$/, "");
  const lines = [
    `# ${t("ar", "brand.name")} — ${t("en", "brand.name")}`,
    "",
    `> ${t("en", "brand.description")} ${t("ar", "brand.description")}`,
    "",
    "Arabic is the default language (/ar); English is under /en.",
    "",
    "## Sections",
    "",
    `- [القرآن الكريم — The Holy Quran](${site}/ar/quran): the 114 surahs${policy.quranText ? ", with Uthmani and simple script" : ""}`,
    `- [الأجزاء — Juz index](${site}/ar/quran/juz)`,
    ...(policy.reciters
      ? [`- [القرّاء — Reciters](${site}/ar/reciters): reciters and their recitations`]
      : []),
    `- [الموسوعة — Encyclopedia](${site}/ar/encyclopedia)`,
    `- [English home](${site}/en)`,
    "",
    "## Optional",
    "",
    `- [Sitemap](${site}/sitemap-index.xml)`,
    `- [Contact](${site}/ar/contact)`,
    "",
  ];
  return new Response(lines.join("\n"), { headers: { "content-type": "text/markdown; charset=utf-8" } });
};
