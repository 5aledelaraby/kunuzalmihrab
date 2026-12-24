// Lighthouse, mobile preset (Moto G Power, slow 4G, simulated), N runs per page; prints and saves medians.
import lighthouse from "lighthouse";
import * as chromeLauncher from "chrome-launcher";
import { writeFileSync, mkdirSync } from "node:fs";
const [out, base, n, ...pages] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const all = {};
for (const p of pages) {
  const runs = [];
  let last;
  for (let i = 0; i < Number(n); i++) {
    const chrome = await chromeLauncher.launch({ chromePath: process.env.CHROME_PATH, chromeFlags: ["--headless=new", "--no-sandbox", "--ignore-certificate-errors", "--allow-insecure-localhost"] });
    const r = await lighthouse(base + p, { port: chrome.port, onlyCategories: ["performance"], output: "json", logLevel: "error" });
    await chrome.kill();
    const a = r.lhr.audits;
    last = r.lhr;
    runs.push({ score: Math.round(r.lhr.categories.performance.score * 100), fcp: Math.round(a["first-contentful-paint"].numericValue), lcp: Math.round(a["largest-contentful-paint"].numericValue), tbt: Math.round(a["total-blocking-time"].numericValue), cls: +a["cumulative-layout-shift"].numericValue.toFixed(3), si: Math.round(a["speed-index"].numericValue), kb: Math.round(a["total-byte-weight"].numericValue / 1024) });
  }
  const m = Object.fromEntries(Object.keys(runs[0]).map((k) => [k, med(runs.map((r) => r[k]))]));
  const net = last.audits["network-requests"]?.details?.items ?? [];
  const byType = {};
  for (const x of net) { const k = x.resourceType ?? "?"; byType[k] ??= { n: 0, kb: 0 }; byType[k].n++; byType[k].kb += (x.transferSize ?? 0) / 1024; }
  for (const k in byType) byType[k].kb = Math.round(byType[k].kb);
  const item = (id) => (last.audits[id]?.details?.items ?? []).slice(0, 8);
  all[p] = { median: m, runs, byType, lcpEl: JSON.stringify(last.audits["lcp-breakdown-insight"]?.details ?? {}).match(/"nodeLabel":"([^"]{0,120})/)?.[1] ?? null, lcpSel: JSON.stringify(last.audits["lcp-breakdown-insight"]?.details ?? {}).match(/"selector":"([^"]{0,160})/)?.[1] ?? null, shifts: JSON.stringify(item("cls-culprits-insight")).slice(0, 1500), longTasks: item("long-tasks"), fonts: net.filter((x) => x.resourceType === "Font").map((x) => [x.url.split("/").pop(), Math.round(x.transferSize / 1024), Math.round(x.networkRequestTime)]) , imgs: net.filter((x) => x.resourceType === "Image").length };
  console.log(p, JSON.stringify(m), JSON.stringify(byType));
}
writeFileSync(`${out}/lh.json`, JSON.stringify(all, null, 1));
