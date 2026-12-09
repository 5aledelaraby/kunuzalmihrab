/* global document */
/**
 * Render the PNG icons and social images from the SVG logo files.
 * Run from the repository root after scripts/brand/wordmarks.py:
 *   node scripts/brand/render-png.mjs
 * Uses the Playwright Chromium already installed for the browser tests.
 */
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const root = process.cwd();
const require = createRequire(join(root, "apps/website/package.json"));
const { chromium } = require("@playwright/test");
const out = resolve(root, "apps/website/public");
const brand = join(out, "brand");
const svgUrl = (name) => `data:image/svg+xml;base64,${readFileSync(join(brand, name)).toString("base64")}`;

const fontDir = join(root, "node_modules/.pnpm");
const find = (prefix, file) => {
  const dir = readdirSync(fontDir).find((d) => d.startsWith(prefix));
  return join(fontDir, dir, "node_modules", file);
};
const plex = find(
  "@fontsource+ibm-plex-sans-arabic@",
  "@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-600-normal.woff2",
);
const inter = find(
  "@fontsource-variable+inter@",
  "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
);
const fonts = `@font-face{font-family:Plex;src:url(data:font/woff2;base64,${readFileSync(plex).toString("base64")})}
@font-face{font-family:Inter;font-weight:100 900;src:url(data:font/woff2;base64,${readFileSync(inter).toString("base64")})}`;

const icons = [
  ["favicon-32.png", 32, "favicon.svg", 0],
  // iOS fills transparent corners with black, so this one is drawn on a solid square.
  ["apple-touch-icon.png", 180, "mark.svg", 0.06],
  ["icon-192.png", 192, "mark.svg", 0],
  ["icon-512.png", 512, "mark.svg", 0],
  // Maskable: the platform crops to a circle or squircle, so keep the mark inside the safe zone.
  ["icon-maskable-512.png", 512, "mark.svg", 0.12],
];

const og = (lang) => {
  const ar = lang === "ar";
  return `<!doctype html><html lang="${lang}" dir="${ar ? "rtl" : "ltr"}"><head><style>${fonts}
  body{margin:0;width:1200px;height:630px;background:#123F35;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:28px;color:#F6F2E9}
  .frame{position:absolute;inset:28px;border:2px solid rgba(211,183,122,.45);border-radius:28px}
  img{height:250px}
  p{margin:0;font:600 40px ${ar ? "Plex" : "Inter"},sans-serif;color:#D3B77A}
  small{font:500 26px Inter,sans-serif;color:#F6F2E9;opacity:.8;letter-spacing:.04em}
  </style></head><body><div class="frame"></div><img src="${svgUrl("logo-primary-dark.svg")}">
  <p>${ar ? "كنوز العلم والهداية بين يديك" : "Treasures of knowledge and guidance in your hands"}</p>
  <small>kunuzalmihrab.com</small></body></html>`;
};

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [file, size, svg, pad] of icons) {
  await page.setViewportSize({ width: size, height: size });
  const inset = Math.round(size * pad);
  const bg = pad ? "#123F35" : "transparent";
  await page.setContent(
    `<body style="margin:0;background:${bg}"><img src="${svgUrl(svg)}" style="display:block;width:${size - 2 * inset}px;height:${size - 2 * inset}px;margin:${inset}px"></body>`,
  );
  await page.screenshot({ path: join(out, file), omitBackground: !pad });
}
for (const lang of ["ar", "en"]) {
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.setContent(og(lang));
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(brand, `og-${lang}.png`) });
}
await browser.close();
console.log("rendered", icons.length, "icons and 2 social images");
