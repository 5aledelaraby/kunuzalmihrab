/**
 * Picture posts for the site's Facebook page (owner request 2026-12-19: "like the Athkar app,
 * varied, chosen short well-known ayahs", three a day). Run by hand:
 *
 *   pnpm --filter @mihrab/website social:build
 *
 * Writes apps/website/public/social/*.jpg and posts.json; the worker (apps/api/src/facebook-post.ts)
 * posts the next one of each kind at its hour. Every text comes as it is from the site's own data:
 * the ayahs from data/quran (verified at load), the hadiths from data/hadith (an-Nawawi's Forty,
 * only those reported by al-Bukhari or Muslim and stored without editing marks), the adhkar from
 * the adhkar page. Nothing is typed in here but the choice of which ones and the image's frame.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { loadQuranDataset } from "@mihrab/quran/node";
import { verifyQuranDataset } from "@mihrab/quran";

const ROOT = join(import.meta.dirname, "../../..");
const OUT = join(ROOT, "apps/website/public/social");
const SITE = "https://kunuzalmihrab.com";

const quran = loadQuranDataset(join(ROOT, "data/quran"));
if (verifyQuranDataset(quran.surahs, quran.ayahs).length) throw new Error("Quran dataset failed its checks");
const byKey = new Map(quran.ayahs.map((a) => [a.key, a]));
const surahName = new Map(quran.surahs.map((s) => [s.number, s.nameArabic]));
const ar = (n: number) => n.toLocaleString("ar-EG");

/** Chosen short, well-known ayahs (a range = consecutive ayahs of one surah). */
const AYAHS = [
  "1:1-7",
  "2:152",
  "2:153",
  "2:186",
  "2:155-157",
  "3:139",
  "3:200",
  "4:28",
  "6:162-163",
  "9:51",
  "10:62",
  "12:86",
  "12:87",
  "13:28",
  "14:7",
  "15:49",
  "16:97",
  "16:128",
  "18:46",
  "20:46",
  "29:69",
  "33:41-42",
  "35:15",
  "39:53",
  "40:44",
  "40:60",
  "47:7",
  "49:10",
  "51:56",
  "52:48",
  "55:13",
  "55:60",
  "64:16",
  "65:2-3",
  "67:2",
  "87:14-15",
  "89:27-30",
  "93:3-5",
  "94:5-8",
  "99:7-8",
  "103:1-3",
  "112:1-4",
  "113:1-5",
  "114:1-6",
  "2:255",
];

/** Chosen duas from the Quran (whole ayahs). */
const DUAS = [
  "2:201",
  "2:250",
  "3:8",
  "3:9",
  "3:16",
  "3:53",
  "3:192",
  "3:194",
  "7:23",
  "7:126",
  "10:85-86",
  "14:40-41",
  "17:80",
  "18:10",
  "20:25-28",
  "21:89",
  "23:97-98",
  "23:109",
  "23:118",
  "25:65",
  "25:74",
  "26:83",
  "28:24",
  "60:5",
  "71:28",
];

/** an-Nawawi's Forty: short ones reported by al-Bukhari or Muslim, stored without editing marks. */
const NAWAWI_OK = ["3", "5", "7", "17", "21", "22", "34", "40"];
const nawawi = (
  JSON.parse(readFileSync(join(ROOT, "data/hadith/collections.json"), "utf8")) as {
    nawawi: { books: { h: [string, string][] }[] };
  }
).nawawi.books.flatMap((b) => b.h);

/** The adhkar page's list (apps/website/src/pages/[locale]/adhkar.astro), read from the page itself. */
const adhkarSrc = readFileSync(join(ROOT, "apps/website/src/pages/[locale]/adhkar.astro"), "utf8");
const ADHKAR = [...adhkarSrc.matchAll(/text: "([^"]+)",\s*(?:count: (\d+),\s*)?ref: "([^"]+)"/g)].map(
  (m) => ({
    text: m[1]!,
    count: Number(m[2] ?? 1),
    ref: m[3]!,
  }),
);
if (ADHKAR.length < 3) throw new Error("adhkar not found");

interface Card {
  id: string;
  kind: "ayah" | "dua" | "hadith" | "dhikr";
  label: string;
  body: string; // HTML of the main text
  quran: boolean;
  ref: string;
  caption: string;
  link: string;
}

function range(spec: string) {
  const [s, r] = spec.split(":") as [string, string];
  const [a, b] = r.split("-").map(Number) as [number, number?];
  const list = [];
  for (let n = a; n <= (b ?? a); n++) {
    const v = byKey.get(`${s}:${n}`);
    if (!v) throw new Error(`no ayah ${s}:${n}`);
    list.push(v);
  }
  return { surah: Number(s), from: a, to: b ?? a, list };
}

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const cards: Card[] = [];

function quranCard(spec: string, kind: "ayah" | "dua", i: number) {
  const { surah, from, to, list } = range(spec);
  const multi = list.length > 1;
  const body = list
    .map((v) => `${esc(v.textUthmani.trim())}${multi ? ` <span class="num">﴿${ar(v.ayah)}﴾</span>` : ""}`)
    .join(" ");
  const plain = list.map((v) => v.textUthmani.trim() + (multi ? ` ﴿${ar(v.ayah)}﴾` : "")).join(" ");
  const where = `سورة ${surahName.get(surah)}: ${from === to ? ar(from) : `${ar(from)}–${ar(to)}`}`;
  const link = `${SITE}/ar/quran/${surah}/${from}`;
  cards.push({
    id: `${kind === "ayah" ? "a" : "d"}${String(i + 1).padStart(2, "0")}`,
    kind,
    label: kind === "dua" ? "دعاء من القرآن" : multi ? "آيات" : "آية",
    body: multi ? body : `﴿${body}﴾`,
    quran: true,
    ref: where,
    caption: `${multi ? plain : `﴿${plain}﴾`}\n[${where}]\n\nاقرأ التفسير واستمع: ${link}`,
    link,
  });
}

AYAHS.forEach((s, i) => quranCard(s, "ayah", i));
DUAS.forEach((s, i) => quranCard(s, "dua", i));
NAWAWI_OK.forEach((n, i) => {
  const h = nawawi.find((x) => x[0] === n);
  if (!h) throw new Error(`no nawawi ${n}`);
  const link = `${SITE}/ar/hadith/nawawi`;
  cards.push({
    id: `h${String(i + 1).padStart(2, "0")}`,
    kind: "hadith",
    label: "حديث",
    body: esc(h[1].trim()),
    quran: false,
    ref: `الأربعون النووية: الحديث ${ar(Number(n))}`,
    caption: `${h[1].trim()}\n\n[الأربعون النووية: الحديث ${ar(Number(n))}]\n\n${link}`,
    link,
  });
});
ADHKAR.forEach((z, i) => {
  const link = `${SITE}/ar/adhkar`;
  const times = z.count > 1 ? ` (${ar(z.count)} مرة)` : "";
  cards.push({
    id: `z${String(i + 1).padStart(2, "0")}`,
    kind: "dhikr",
    label: "ذكر",
    body: esc(z.text) + (times ? `<span class="times">${times}</span>` : ""),
    quran: false,
    ref: z.ref,
    caption: `${z.text}${times}\n\n[${z.ref}]\n\n${link}`,
    link,
  });
});

const COLORS = { ayah: "#075c54", dua: "#8a3f6d", hadith: "#9a4a2f", dhikr: "#5b4bb0" } as const;
const font = (f: string) =>
  `data:font/woff2;base64,${readFileSync(join(ROOT, "apps/website/node_modules/@fontsource", f)).toString("base64")}`;
const mark = readFileSync(join(ROOT, "apps/website/public/brand/mark.svg"), "utf8");

const page = (c: Card) => `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>
@font-face{font-family:Q;src:url(${font("amiri-quran/files/amiri-quran-arabic-400-normal.woff2")})}
@font-face{font-family:P;font-weight:400;src:url(${font("ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-400-normal.woff2")})}
@font-face{font-family:P;font-weight:700;src:url(${font("ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-700-normal.woff2")})}
*{margin:0;box-sizing:border-box}
body{width:1080px;height:1350px;background:radial-gradient(circle at 50% 35%,#fffdf6,#f3ead6);font-family:P;color:#2a2418;display:flex}
.frame{margin:44px;flex:1;border:3px solid #c9a75a;border-radius:36px;position:relative;display:flex;flex-direction:column;align-items:center;padding:70px 80px 0;overflow:hidden;
 box-shadow:inset 0 0 0 12px #fffaf0,inset 0 0 0 14px ${COLORS[c.kind]}33}
.top{display:flex;flex-direction:column;align-items:center;gap:18px}
.top svg{width:110px;height:110px}
.label{font-weight:700;font-size:38px;color:#fff;background:${COLORS[c.kind]};padding:8px 34px 12px;border-radius:999px}
.main{flex:1;display:flex;align-items:center;justify-content:center;width:100%}
.text{text-align:center;line-height:1.9}
.q{font-family:Q;line-height:2.15}
.num{color:#b08a3a;font-size:.8em}
.times{display:block;font-size:.6em;color:${COLORS[c.kind]};margin-top:12px}
.ref{font-weight:700;font-size:34px;color:${COLORS[c.kind]};text-align:center}
.ref{margin-bottom:38px}
.site{width:calc(100% + 160px);margin:0 -80px;background:${COLORS[c.kind]};color:#fff;text-align:center;padding:22px 0 30px}
.site .n{font-weight:700;font-size:78px;line-height:1.3}
.site .u{font-size:38px;letter-spacing:1px;direction:ltr;opacity:.92}
</style></head><body><div class="frame">
<div class="top">${mark}<div class="label">${c.label}</div></div>
<div class="main"><div class="text ${c.quran ? "q" : ""}" id="t">${c.body}</div></div>
<div class="ref">${esc(c.ref)}</div>
<div class="site"><div class="n">كنوز المحراب</div><div class="u">kunuzalmihrab.com</div></div>
</div></body></html>`;

// Used by social-videos.ts: hand over each card's finished page and stop, so the video frame is the same design.
if (process.env.CARDS_JSON) {
  writeFileSync(
    process.env.CARDS_JSON,
    JSON.stringify(cards.map((c) => ({ id: c.id, kind: c.kind, quran: c.quran, html: page(c) }))),
  );
  process.exit(0);
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
for (const c of cards) {
  await tab.setContent(page(c));
  await tab.evaluate(() => document.fonts.ready);
  // Largest font size (from 88px for the Quran, 72px otherwise, down) at which the text fits its box.
  await tab.evaluate(
    ({ quran }) => {
      const t = document.getElementById("t")!;
      const box = t.parentElement!;
      for (let s = quran ? 88 : 72; s >= 22; s -= 2) {
        t.style.fontSize = `${s}px`;
        if (t.scrollHeight <= box.clientHeight - 70 && t.scrollWidth <= box.clientWidth) break;
      }
    },
    { quran: c.quran },
  );
  await tab.screenshot({ path: join(OUT, `${c.id}.jpg`), type: "jpeg", quality: 86 });
}
await browser.close();

const posts = cards.map((c) => ({
  id: c.id,
  kind: c.kind,
  image: `/social/${c.id}.jpg`,
  caption: c.caption,
}));
writeFileSync(join(OUT, "posts.json"), `${JSON.stringify(posts, null, 2)}\n`);
console.info(
  Object.entries(Object.groupBy(cards, (c) => c.kind))
    .map(([k, v]) => `${k} ${v!.length}`)
    .join(", "),
);
