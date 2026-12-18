// @ts-check
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@astrojs/react";
import { defineConfig } from "astro/config";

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

/sw.js
  Cache-Control: no-cache
`;
        writeFileSync(new URL("_headers", dir), headers);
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
