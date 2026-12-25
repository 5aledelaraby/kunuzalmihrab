// @ts-check
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@astrojs/react";
import { defineConfig } from "astro/config";
import { LOCALES } from "@mihrab/i18n";

const API_URL = process.env.PUBLIC_API_URL ?? "http://localhost:8787";

/**
 * Writes Cloudflare static-asset headers at build time so the Content-Security-Policy
 * names this environment's API origin. Audio streams only from MP3Quran servers.
 */
function securityHeaders() {
  return {
    name: "kunuz-al-mihrab-security-headers",
    hooks: {
      /** @param {{ dir: URL }} options */
      "astro:build:done": ({ dir }) => {
        const api = new URL(API_URL).origin;
        // Every inline script the build wrote (theme, redirects, island loader…), by its SHA-256:
        // with hashes listed, current browsers run only these inline scripts and ignore
        // 'unsafe-inline', which stays for very old browsers that do not know hashes.
        const hashes = new Set();
        const scan = (/** @type {string} */ d) => {
          for (const e of readdirSync(d, { withFileTypes: true })) {
            const p = join(d, e.name);
            if (e.isDirectory()) scan(p);
            else if (e.name.endsWith(".html")) {
              const html = readFileSync(p, "utf8");
              for (const m of html.matchAll(/<script(?![^>]*\ssrc=)([^>]*)>([\s\S]*?)<\/script>/g)) {
                const type = /\stype="([^"]+)"/.exec(m[1] ?? "")?.[1];
                if (type && type !== "module" && type !== "text/javascript") continue;
                hashes.add(
                  `'sha256-${createHash("sha256")
                    .update(m[2] ?? "")
                    .digest("base64")}'`,
                );
              }
            }
          }
        };
        scan(fileURLToPath(dir));
        if (hashes.size > 40) throw new Error(`too many distinct inline scripts for the CSP: ${hashes.size}`);
        const csp = [
          "default-src 'self'",
          `script-src 'self' 'unsafe-inline' ${[...hashes].sort().join(" ")} https://static.cloudflareinsights.com`,
          "style-src 'self' 'unsafe-inline'",
          "font-src 'self' https://verses.quran.foundation",
          "img-src 'self' data: blob:",
          "media-src 'self' blob: https://*.mp3quran.net https://audio.qurancdn.com https://download.quranicaudio.com",
          // Prayer times (AlAdhan), tafsir (AlQuran Cloud) and hadith (HadeethEnc) are read in the browser.
          `connect-src 'self' ${api} https://api.alquran.cloud https://hadeethenc.com https://api.quran.com https://cloudflareinsights.com`,
          "object-src 'none'",
          "base-uri 'self'",
          "frame-ancestors 'none'",
          "form-action 'self'",
        ].join("; ");
        // Only production may be indexed; every other build also says so in a header.
        const robots = process.env.MIHRAB_ENV === "production" ? "" : "\n  X-Robots-Tag: noindex, nofollow";
        // Only the recitation checker runs WebAssembly (the on-device model); 'wasm-unsafe-eval' allows
        // compiling WebAssembly there, not JavaScript eval, and no other page gets it.
        const cspWasm = csp.replace("script-src 'self'", "script-src 'self' 'wasm-unsafe-eval'");
        const headers = `/*
  Content-Security-Policy: ${csp}${robots}
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(self), geolocation=(self), accelerometer=(self), gyroscope=(self), magnetometer=(self), payment=()
  Strict-Transport-Security: max-age=31536000; includeSubDomains

/:locale/tajweed/check
  ! Content-Security-Policy
  Content-Security-Policy: ${cspWasm}

/_astro/*
  Cache-Control: public, max-age=31536000, immutable

/data/*
  Cache-Control: public, max-age=3600

/data/books/*
  ! Cache-Control
  Cache-Control: public, max-age=31536000, immutable

/icons/*
  Cache-Control: public, max-age=86400, stale-while-revalidate=2592000

/sw.js
  Cache-Control: no-cache
`;
        writeFileSync(new URL("_headers", dir), headers);

        /**
         * Legacy addresses that search engines still hold and that no longer exist. Search Console
         * (8-21 Dec 2026) showed 219 impressions going to 404s: /ar/qibla (102), /pt/qibla (50),
         * /nl/qibla (40), /en/qibla (8), and /{ar,en,nl}/prayer-times (19). /{locale}/qibla is its
         * own page now (owner request, 24 Dec 2026), so only prayer-times still redirects, to
         * /{locale}/prayer. Written for every published locale, not just the three that showed up,
         * so a language that surfaces later is already covered.
         */
        // 700001 is a reciter id that was indexed and is no longer in the dataset (1 impression in
        // the same export): it goes to the reciters index rather than to a 404.
        const legacy = ["prayer-times"];
        const redirects = [
          "",
          ...LOCALES.flatMap((locale) => legacy.map((old) => `/${locale}/${old} /${locale}/prayer 301`)),
          ...LOCALES.map((locale) => `/${locale}/reciters/700001 /${locale}/reciters 301`),
          // The Moses-and-al-Khidr topic is a story page now (owner decision, 2026-12-23): the old
          // topic URL keeps its ranking and lands on the story in Arabic and English, and on the
          // topics index elsewhere.
          ...LOCALES.map((locale) =>
            ["ar", "en"].includes(locale)
              ? `/${locale}/topics/musa-alkhidr /${locale}/stories/musa-khidr 301`
              : `/${locale}/topics/musa-alkhidr /${locale}/topics 301`,
          ),
          // Folders that hold pages but have none of their own: the header's back button and
          // visitors who shorten an address land there.
          ...["ar", "en"].flatMap((locale) => [
            `/${locale}/quran/page /${locale}/quran/page/1 301`,
            `/${locale}/quran/hizb /${locale}/quran/juz 301`,
            `/${locale}/reciters/riwayah /${locale}/reciters 301`,
            `/${locale}/tajweed/matn /${locale}/tajweed 301`,
          ]),
          // Books taken out of the library, because every digital copy of their text has typing errors
          // in the ayahs it quotes: to the books of their subject.
          ...["ar", "en"].flatMap((locale) =>
            Object.entries({
              "maalim-sunan": "hadith-commentary",
              "dalil-falihin": "hadith-commentary",
              "fatawa-hadithiyya": "fiqh-general",
              "hujjat-allah-baligha": "usul",
            }).map(([book, subject]) => `/${locale}/books/${book} /${locale}/books/subject/${subject} 302`),
          ),
          // Half-made addresses that the menu of each ayah used to carry in its template, and that search
          // engines noted as pages: to the list of the juzs, and to the first page of the mushaf (the
          // other languages reach the English one through the site worker).
          ...LOCALES.map((l) => `/${l}/quran/juz/__JUZ__ /${l}/quran/juz 301`),
          ...["ar", "en"].map((l) => `/${l}/quran/page/__PAGE__ /${l}/quran/page/1 301`),
          "/quran /ar/quran 301",
          // Pages written in Arabic and English only. The menus of the other languages link to them as
          // they do to the other Arabic-and-English pages, which the site worker sends to English;
          // these are not on its list (run_worker_first) and answered 404. The rules with a star come
          // last: every rule after the first of them counts towards the limit of 100 such rules.
          ...LOCALES.filter((l) => l !== "ar" && l !== "en").map((l) => `/${l}/stories /en/stories 302`),
          ...LOCALES.filter((l) => l !== "ar" && l !== "en").flatMap((l) =>
            ["stories", "books", "encyclopedia", "duas"].map(
              (section) => `/${l}/${section}/* /en/${section}/:splat 302`,
            ),
          ),
          // Addresses of the Quran without a language (/quran/17/10, /quran/17), which search engines
          // hold and which answered 404: to the same place in Arabic, the only language with a page
          // for every ayah.
          "/quran/* /ar/quran/:splat 301",
          "",
        ].join("\n");
        writeFileSync(new URL("_redirects", dir), redirects);
      },
    },
  };
}

export default defineConfig({
  site: process.env.SITE_URL ?? "http://localhost:4321",
  output: "static",
  trailingSlash: "never",
  build: { format: "file", inlineStylesheets: "auto" },
  integrations: [react(), securityHeaders()],
  redirects: { "/": "/ar" },
  prefetch: { prefetchAll: false, defaultStrategy: "hover" },
  vite: {
    build: { assetsInlineLimit: 0 },
    ssr: { noExternal: [/^@mihrab\//] },
  },
});
