/* global URL, console */
// After `astro build`: lists what a visitor's browser saves in the background so the site and the
// whole Quran open without internet (src/scripts/offline-warm.ts reads dist/offline-manifest.json).
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const dist = new URL("../dist/", import.meta.url).pathname;
const files = (dir) => (existsSync(join(dist, dir)) ? readdirSync(join(dist, dir)) : []);

const assets = [
  ...files("_astro")
    // The tajweed checker's runtime (onnxruntime, ~15 MB) loads only when someone uses it.
    .filter((f) => !f.endsWith(".map") && !f.endsWith(".wasm") && !f.startsWith("ort."))
    .map((f) => `/_astro/${f}`),
  // The section pictures: without them the offline home page is a grid of empty boxes.
  ...["s", "k", "c"].flatMap((d) => files(`icons/${d}`).map((f) => `/icons/${d}/${f}`)),
  // plain.json only serves «identify an ayah by voice», which needs the internet anyway.
  ...files("data")
    .filter((f) => f.endsWith(".json") && f !== "plain.json")
    .map((f) => `/data/${f}`),
  "/manifest.webmanifest",
  "/favicon.svg",
  "/icon-192.png",
  // Last, because they are large: the art on the ayah pictures people share. The rest of brand/ is for
  // other sites (link previews, logos) and no page here shows it.
  "/brand/mark-dark.svg",
  "/brand/share-palm.webp",
  "/brand/share-wheat.webp",
].filter((p) => existsSync(join(dist, p)) && statSync(join(dist, p)).isFile());

const TOOLS = [
  "adhkar",
  "hadith",
  "khatma",
  "hifz",
  "topics",
  "duas",
  "search",
  "reciters",
  "library",
  "encyclopedia",
  "contact",
];
const pages = {};
// Every language of the site: the folders of dist/ that hold a Quran index.
const languages = readdirSync(dist).filter(
  (d) => /^[a-z]{2}$/.test(d) && existsSync(join(dist, d, "quran.html")),
);
for (const l of languages) {
  const list = [`/${l}`, `/${l}/quran`];
  for (let n = 1; n <= 114; n++) list.push(`/${l}/quran/${n}`);
  for (const t of TOOLS) list.push(`/${l}/${t}`);
  pages[l] = list.filter((p) => existsSync(join(dist, `${p}.html`)));
}

const hash = createHash("sha1");
for (const p of [...assets, ...Object.values(pages).flat()]) {
  const f =
    existsSync(join(dist, p)) && statSync(join(dist, p)).isFile() ? join(dist, p) : join(dist, `${p}.html`);
  hash.update(p).update(readFileSync(f));
}
const version = hash.digest("hex").slice(0, 12);
writeFileSync(join(dist, "offline-manifest.json"), JSON.stringify({ version, assets, pages }));
console.log(
  `offline manifest ${version}: ${assets.length} files, ${pages.ar.length} pages in ${languages.length} languages`,
);
