/* global fetch, console, process */
// Tells Bing, Yandex and the other IndexNow engines that the live site changed, so they crawl it
// again soon (adapted from vicuna-eg.com). Run after a production deploy:
//   node apps/website/scripts/indexnow.mjs
// Sends every address in the live sitemaps, with the public key file /<key>.txt from public/
// (the key is not a secret: the engines check that the file is on the site).
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HOST = "kunuzalmihrab.com";
const SITE = `https://${HOST}`;
const here = dirname(fileURLToPath(import.meta.url));
const keyFile = readdirSync(join(here, "../public")).find((f) => /^[0-9a-f]{32}\.txt$/.test(f));
if (!keyFile) throw new Error("No IndexNow key file in public/");
const key = keyFile.slice(0, -4);

const locs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const index = await (await fetch(`${SITE}/sitemap-index.xml`)).text();
const urls = [];
for (const sitemap of locs(index)) urls.push(...locs(await (await fetch(sitemap)).text()));
urls.push(`${SITE}/llms.txt`);

let sent = 0;
for (let i = 0; i < urls.length; i += 10_000) {
  const urlList = urls.slice(i, i + 10_000);
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: HOST, key, keyLocation: `${SITE}/${keyFile}`, urlList }),
  });
  console.log(`IndexNow: ${urlList.length} addresses sent, answer ${res.status} ${res.statusText}`);
  if (!res.ok && res.status !== 202) process.exit(1);
  sent += urlList.length;
}
console.log(`IndexNow: ${sent} addresses in total`);
