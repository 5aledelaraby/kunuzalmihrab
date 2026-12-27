/* eslint-disable -- a standalone Node script, run by .github/workflows/android-offline.yml. */
// Proves the APK's bundle reads with no connection: it serves the bundled site from this machine,
// opens it in Chromium with every request that is not to this machine refused, and reads pages.
// The server resolves paths the way MainActivity.java does, so a page that only works because the
// build happened to be served some other way still fails here.
import { existsSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { chromium } from "@playwright/test";

const root = process.argv[2];
if (!root || !existsSync(root)) {
  console.error("usage: node offline-check.mjs <bundle dir>");
  process.exit(2);
}

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".xml": "application/xml",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".mp3": "audio/mpeg",
  ".bin": "application/octet-stream",
};

/** The same path-to-file shapes the app tries, in the same order. */
function resolveFile(pathname) {
  let clean = decodeURIComponent(pathname);
  if (clean === "/") clean = "/ar";
  if (clean.endsWith("/")) clean = clean.slice(0, -1);
  for (const shape of [clean, `${clean}.html`, `${clean}/index.html`]) {
    const file = join(root, shape);
    if (existsSync(file) && statSync(file).isFile()) return file;
  }
  return null;
}

const server = createServer(async (request, response) => {
  const path = new URL(request.url ?? "/", "http://127.0.0.1").pathname;
  const file = resolveFile(path);
  if (!file) {
    response.writeHead(404, { "content-type": "text/plain" });
    response.end("not in the bundle");
    return;
  }
  response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
  response.end(await readFile(file));
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const port = server.address().port;
const base = `http://127.0.0.1:${port}`;

const browser = await chromium.launch();
const context = await browser.newContext({ locale: "ar", viewport: { width: 390, height: 844 } });

let refused = 0;
await context.route("**/*", (route) => {
  const url = new URL(route.request().url());
  if (url.host === `127.0.0.1:${port}`) return route.continue();
  refused += 1;
  return route.abort();
});

const page = await context.newPage();
const problems = [];
const missingFiles = [];
page.on("response", (response) => {
  const url = response.url();
  if (!url.startsWith(base) || response.status() < 400) return;
  // The API and the pages that call it are online-only by design; everything else must be here.
  if (/\/(v1|qf|audio-timing|fb|geo|recite|t)(\/|\?|$)/.test(new URL(url).pathname)) return;
  missingFiles.push(`${response.status()} ${new URL(url).pathname}`);
});

const CASES = [
  ["/ar", "كنوز المحراب"],
  ["/ar/quran", "القرآن الكريم"],
  ["/ar/quran/1", "ٱلْحَمْدُ"],
  ["/ar/quran/2", "البقرة"],
  ["/ar/encyclopedia/tafsir", "تفسير"],
  ["/ar/books", "الكتب الإسلامية"],
  ["/ar/adhkar", "أذكار"],
  ["/en/quran/1", "Al-Fatihah"],
];

for (const [path, needle] of CASES) {
  const response = await page.goto(base + path, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(400);
  const status = response?.status() ?? 0;
  let text = "";
  try {
    text = await page.locator("body").innerText();
  } catch (error) {
    text = "";
  }
  const found = text.includes(needle);
  console.log(
    `${path}: HTTP ${status}, ${text.length} chars of text, "${needle}" ${found ? "found" : "MISSING"}`,
  );
  if (status !== 200) problems.push(`${path}: HTTP ${status}`);
  if (!found) problems.push(`${path}: the page does not show "${needle}"`);
}

// A link inside the app must stay inside the app: the Quran index opens a surah without network.
const surahLink = page.locator('a[href*="/quran/1"]').first();
if ((await surahLink.count()) > 0) {
  await page.goto(base + "/ar/quran", { waitUntil: "domcontentloaded" });
  await surahLink.click();
  await page.waitForTimeout(600);
  const url = page.url();
  const text = await page.locator("body").innerText();
  console.log(`link from /ar/quran went to ${url.replace(base, "")} and shows ${text.length} chars`);
  if (!text.includes("ٱلْحَمْدُ")) problems.push("a surah link from the Quran index did not open the surah");
} else {
  problems.push("/ar/quran has no link to a surah");
}

if (missingFiles.length > 0)
  problems.push(`files the pages asked for and the bundle lacks: ${missingFiles.slice(0, 10).join(", ")}`);

await browser.close();
server.close();

console.log(`\nrequests refused (outside the device): ${refused}`);
if (problems.length > 0) {
  console.error(`\nOFFLINE CHECK FAILED:\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
console.log("OFFLINE CHECK PASSED: every page above rendered from the bundle with no network at all.");
