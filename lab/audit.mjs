// SEO audit of a built site: node audit.mjs <dist> <outDir>
import { readdirSync, readFileSync, writeFileSync, mkdirSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";
import { createHash } from "node:crypto";
const [dist, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const SITE = "https://kunuzalmihrab.com";
const files = [];
(function walk(d) {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) walk(p);
    else files.push(p);
  }
})(dist);
const rel = (p) => "/" + relative(dist, p).replace(/\\/g, "/");
const html = files.filter((f) => f.endsWith(".html"));
const byTop = {};
for (const f of files) {
  const r = rel(f).split("/");
  const k = r.length > 2 ? r[1] : "(root)";
  byTop[k] = (byTop[k] ?? 0) + 1;
}
const dec = (s) =>
  s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const attr = (tag, n) => { const m = new RegExp(`\\s${n}="([^"]*)"`).exec(tag); return m ? dec(m[1]) : undefined; };
const pages = new Map();
const inbound = new Map();
const problems = {};
const add = (k, v) => { (problems[k] ??= { n: 0, ex: [] }).n++; if (problems[k].ex.length < 25) problems[k].ex.push(v); };
const redirects = new Map();
if (existsSync(join(dist, "_redirects")))
  for (const l of readFileSync(join(dist, "_redirects"), "utf8").split("\n")) {
    const [a, b] = l.trim().split(/\s+/);
    if (a) redirects.set(a, b);
  }
const FULL_ONLY = /^\/([a-z]{2})\/(quran\/(?:page|juz|hizb)(?:\/.*)?|reciters\/.+|hadith\/.+|tajweed(?:\/.+)?|library|encyclopedia|sources)$/;
for (const f of html) {
  const h = readFileSync(f, "utf8");
  const path = rel(f).replace(/\.html$/, "").replace(/\/index$/, "") || "/";
  const title = dec(/<title>([\s\S]*?)<\/title>/.exec(h)?.[1] ?? "");
  const metas = [...h.matchAll(/<meta\s[^>]*>/g)].map((m) => m[0]);
  const meta = (n) => { const t = metas.find((m) => attr(m, "name") === n || attr(m, "property") === n); return t ? attr(t, "content") : undefined; };
  const links = [...h.matchAll(/<link\s[^>]*>/g)].map((m) => m[0]);
  const canonical = links.filter((l) => attr(l, "rel") === "canonical").map((l) => attr(l, "href"));
  const alts = links.filter((l) => attr(l, "rel") === "alternate" && attr(l, "hreflang")).map((l) => [attr(l, "hreflang"), attr(l, "href")]);
  const main = /<main[\s\S]*?<\/main>/.exec(h)?.[0] ?? "";
  const text = dec(main.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<template[\s\S]*?<\/template>|<svg[\s\S]*?<\/svg>/g, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
  const heads = [...main.matchAll(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/g)].map((m) => [+m[1], dec(m[2].replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim()]);
  const ld = [];
  for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { const j = JSON.parse(m[1]); ld.push(j["@type"] ?? (j["@graph"] ? "@graph" : "?")); } catch { add("json-ld does not parse", path); }
  }
  const imgsNoAlt = [...main.matchAll(/<img\s[^>]*>/g)].filter((m) => !/\salt=/.test(m[0])).length;
  const hrefs = new Set([...h.matchAll(/<a\s[^>]*?href="([^"#?]*)[^"]*"/g)].map((m) => decodeURIComponent(dec(m[1]))).filter((x) => x.startsWith("/") || x.startsWith(SITE)).map((x) => x.replace(SITE, "").replace(/\/$/, "") || "/"));
  const mainHrefs = new Set([...main.matchAll(/<a\s[^>]*?href="([^"#?]*)[^"]*"/g)].map((m) => decodeURIComponent(dec(m[1]))).filter((x) => x.startsWith("/")).map((x) => x.replace(/\/$/, "") || "/"));
  pages.set(path, {
    path, title, desc: meta("description") ?? "", robots: meta("robots"), canonical, alts, h1: heads.filter((x) => x[0] === 1).map((x) => x[1]),
    h2: heads.filter((x) => x[0] === 2).map((x) => x[1]), words: text.split(" ").length, hash: createHash("sha1").update(text).digest("hex"),
    ld, og: meta("og:image"), size: h.length, hrefs, mainHrefs, imgsNoAlt, lang: /<html[^>]*\slang="([^"]+)"/.exec(h)?.[1], text,
  });
}
for (const p of pages.values()) for (const x of p.hrefs) {
  if (x !== p.path) { const s = inbound.get(x) ?? [0, 0]; s[0]++; if (p.mainHrefs.has(x)) s[1]++; inbound.set(x, s); }
}
const all = new Set(files.map(rel));
const exists = (x) => pages.has(x) || all.has(x) || x === "/";
const linkErr = new Map();
for (const p of pages.values()) for (const x of p.hrefs) {
  if (exists(x)) continue;
  const why = redirects.has(x) ? "link to a redirect" : FULL_ONLY.test(x) ? "link to a page redirected by the worker (302)" : "broken link";
  const k = `${why}|${x}`; const s = linkErr.get(k) ?? [0, p.path]; s[0]++; linkErr.set(k, s);
}
const titles = new Map(), descs = new Map(), hashes = new Map();
const push = (m, k, v) => (m.get(k) ?? m.set(k, []).get(k)).push(v);
const seo = [...pages.values()].filter((p) => p.path !== "/404" && p.path !== "/");
for (const p of seo) {
  const no = /noindex/.test(p.robots ?? "");
  if (no) { add("noindex", p.path); continue; }
  if (!p.title) add("no title", p.path);
  if (!p.desc) add("no description", p.path);
  if (p.canonical.length !== 1) add("canonical count is not 1", `${p.path} ${p.canonical.length}`);
  else if (p.canonical[0] !== SITE + p.path) add("canonical is not self", `${p.path} -> ${p.canonical[0]}`);
  if (p.h1.length !== 1) add("h1 count is not 1", `${p.path} ${p.h1.length}`);
  if (p.title.length > 70) add("title over 70 characters", `${p.path} (${p.title.length}) ${p.title}`);
  if (p.desc.length < 70) add("description under 70 characters", `${p.path} (${p.desc.length})`);
  if (p.words < 80) add("main text under 80 words", `${p.path} (${p.words})`);
  if (p.imgsNoAlt) add("image without alt", p.path);
  for (const [l, href] of p.alts) {
    const o = pages.get((href ?? "").replace(SITE, ""));
    if (!o) { add("hreflang to a page that does not exist", `${p.path} -> ${l} ${href}`); continue; }
    if (!o.alts.some(([, h2]) => h2 === SITE + p.path)) add("hreflang is not mutual", `${p.path} -> ${href}`);
  }
  push(titles, `${p.title}`, p.path); push(descs, p.desc, p.path); push(hashes, p.hash, p.path);
  if (!(inbound.get(p.path)?.[0])) add("no internal link to it", p.path);
  else if (inbound.get(p.path)[0] < 3) add("under 3 internal links to it", p.path);
  if (p.ld.length !== new Set(p.ld).size) add("same JSON-LD type twice", `${p.path} ${p.ld}`);
}
const dup = (m) => [...m.entries()].filter(([, v]) => v.length > 1);
// sitemaps
const sm = new Map();
for (const f of files.filter((f) => /sitemap-.*\.xml$/.test(f))) {
  const x = readFileSync(f, "utf8"); const l = [...x.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]); sm.set(rel(f), { urls: l.length, bytes: x.length, lastmod: (x.match(/<lastmod>/g) ?? []).length });
  if (!f.endsWith("sitemap-index.xml")) for (const u of l) {
    const p = pages.get(u.replace(SITE, "")); if (!p) add("sitemap address does not exist", u); else { p.inSitemap = true; if (/noindex/.test(p.robots ?? "")) add("sitemap lists a noindex page", u); }
  }
}
for (const p of seo) if (!/noindex/.test(p.robots ?? "") && !p.inSitemap) add("indexable but not in a sitemap", p.path);
// near duplicates across languages: how much of the page is Latin/English in non-English pages
const EN = /\b(the|and|of|with|your|from|for|to|in|is|you|each)\b/gi;
const lang = {};
for (const p of seo) {
  const l = p.path.split("/")[1]; if (l === "en" || l === "ar") continue;
  const sec = p.path.split("/").slice(2, 3).join("/") + (p.path.split("/").length > 3 ? "/*" : "");
  const en = (p.text.match(EN) ?? []).length; const words = p.words;
  const k = sec; const s = (lang[k] ??= { pages: 0, enWords: 0, words: 0, titleEn: 0, exTitle: "" }); s.pages++; s.enWords += en; s.words += words;
  if ((p.title.match(EN) ?? []).length || (p.title && pages.get(p.path.replace(/^\/[a-z]{2}/, "/en"))?.title.split(" · ")[0] === p.title.split(" · ")[0])) { s.titleEn++; s.exTitle ||= `${p.path}: ${p.title}`; }
}
const sect = {};
for (const p of seo) { const s = p.path.split("/"); const k = `${s[2] ?? "home"}${s.length > 3 ? "/*" : ""}${s.length > 4 ? "/*" : ""}`; const o = (sect[k] ??= { pages: 0, words: 0, min: 1e9, inbound: 0, minIn: 1e9, size: 0 }); o.pages++; o.words += p.words; o.min = Math.min(o.min, p.words); const i = inbound.get(p.path)?.[0] ?? 0; o.inbound += i; o.minIn = Math.min(o.minIn, i); o.size += p.size; }
for (const o of Object.values(sect)) { o.words = Math.round(o.words / o.pages); o.inbound = Math.round(o.inbound / o.pages); o.size = Math.round(o.size / o.pages / 1024); }
writeFileSync(join(out, "summary.json"), JSON.stringify({
  files: files.length, html: html.length, byTop, sections: sect, sitemaps: Object.fromEntries(sm),
  problems, linkErrors: [...linkErr.entries()].sort((a, b) => b[1][0] - a[1][0]).slice(0, 80).map(([k, v]) => `${k} x${v[0]} e.g. ${v[1]}`),
  linkErrorCount: linkErr.size,
  duplicateTitles: dup(titles).length, duplicateTitleExamples: dup(titles).sort((a, b) => b[1].length - a[1].length).slice(0, 40).map(([t, v]) => [t, v.length, v.slice(0, 4)]),
  duplicateDescriptions: dup(descs).length, duplicateDescriptionExamples: dup(descs).sort((a, b) => b[1].length - a[1].length).slice(0, 40).map(([t, v]) => [t.slice(0, 80), v.length, v.slice(0, 4)]),
  duplicateBodies: dup(hashes).length, duplicateBodyExamples: dup(hashes).slice(0, 30).map(([, v]) => [v.length, v.slice(0, 4)]),
  englishInOtherLanguages: lang,
}, null, 1));
// one line for each page except the ayah pages and pages whose text is Quran only
writeFileSync(join(out, "pages.tsv"), ["path\ttitle\tdesc\th1\th2\twords\tinbound\tinMain\tld"].concat(
  seo.filter((p) => !/^\/ar\/quran\/\d+\/\d+$/.test(p.path)).map((p) => [p.path, p.title, p.desc, p.h1.join(" | "), p.h2.slice(0, 12).join(" | "), p.words, ...(inbound.get(p.path) ?? [0, 0]), p.ld.join(",")].map((x) => String(x).replace(/[\t\n]/g, " ")).join("\t"))).join("\n"));
console.log("pages", html.length, "files", files.length);
