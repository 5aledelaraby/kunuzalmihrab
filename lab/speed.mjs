// Lighthouse, mobile preset (slow 4G, simulated). Both versions on the same machine, turn by turn; medians.
import lighthouse from "lighthouse";
import * as chromeLauncher from "chrome-launcher";
import { writeFileSync, readFileSync } from "node:fs";
import { brotliCompressSync } from "node:zlib";
import { pages, part, versions, D } from "./lib.mjs";
const out = process.argv[2], N = Number(process.env.N ?? 9);
const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const all = {};
for (const p of part(pages("speed"))) {
  const runs = {}, last = {};
  for (let i = 0; i < N; i++) for (const [v, base] of versions()) {
    const chrome = await chromeLauncher.launch({ chromePath: process.env.CHROME_PATH, chromeFlags: ["--headless=new", "--no-sandbox", "--ignore-certificate-errors", "--allow-insecure-localhost"] });
    try {
      const r = await lighthouse(base + p, { port: chrome.port, onlyCategories: ["performance"], output: "json", logLevel: "error" });
      const a = r.lhr.audits; last[v] = r.lhr;
      const net = a["network-requests"]?.details?.items ?? [];
      const kb = (t) => Math.round(net.filter((x) => x.resourceType === t).reduce((s, x) => s + (x.transferSize ?? 0), 0) / 1024);
      (runs[v] ??= []).push({ score: Math.round(r.lhr.categories.performance.score * 100), fcp: Math.round(a["first-contentful-paint"].numericValue), lcp: Math.round(a["largest-contentful-paint"].numericValue), tbt: Math.round(a["total-blocking-time"].numericValue), cls: +a["cumulative-layout-shift"].numericValue.toFixed(3), si: Math.round(a["speed-index"].numericValue), kb: Math.round(a["total-byte-weight"].numericValue / 1024), js: kb("Script"), css: kb("Stylesheet"), font: kb("Font"), img: kb("Image"), el: 0, doc: kb("Document"), fetch: kb("Fetch"), req: net.length });
    console.log("run", v, p, r.lhr.audits["largest-contentful-paint"].numericValue | 0, r.lhr.categories.performance.score, (JSON.stringify(a["lcp-breakdown-insight"]?.details ?? {}).match(/"selector":"([^"]{0,160})/) ?? [])[1]); } catch (e) { console.log("error", p, v, String(e).slice(0, 200)); }
    await chrome.kill();
  }
  all[p] = {};
  for (const v in runs) {
    const m = Object.fromEntries(Object.keys(runs[v][0]).map((k) => [k, med(runs[v].map((r) => r[k]))]));
    const l = last[v], html = readFileSync(`${D[v]}${p}.html`);
    const net = (l.audits["network-requests"]?.details?.items ?? []).map((x) => [x.url.replace(/^https:\/\/localhost:\d+/, ""), x.resourceType, Math.round((x.transferSize ?? 0) / 102.4) / 10, Math.round(x.networkRequestTime), x.priority]);
    all[p][v] = { median: m, runs: runs[v], html: Math.round(html.length / 1024), dom: l.audits["dom-size-insight"]?.numericValue ?? l.audits["dom-size-insight"]?.details?.debugData, lcpEl: (JSON.stringify(l.audits["lcp-breakdown-insight"]?.details ?? {}).match(/"selector":"([^"]{0,160})/) ?? [])[1], cls: JSON.stringify(l.audits["cls-culprits-insight"]?.details?.items ?? []).slice(0, 1200), long: (l.audits["long-tasks"]?.details?.items ?? []).slice(0, 6), unusedJs: (l.audits["unused-javascript"]?.details?.items ?? []).map((x) => [x.url.split("/").pop(), Math.round(x.totalBytes / 1024), Math.round(x.wastedBytes / 1024)]), net };
    console.log(v, p, JSON.stringify(m));
  }
  writeFileSync(`${out}/speed.json`, JSON.stringify(all, null, 1));
}
