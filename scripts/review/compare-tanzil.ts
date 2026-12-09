/**
 * Read-only comparison of the current Quran text (Quran.com, edition v1) with a Tanzil
 * download kept OUTSIDE the repository (verbatim, with its copyright block). Writes nothing
 * to data/; the report goes to reports/review/.
 *
 *   pnpm review:tanzil -- /path/to/staging/tanzil
 *
 * Expects uthmani.xml and simple-clean.xml from https://tanzil.net/download (marks and sajdah
 * signs on). In the XML form the basmala is a separate attribute, so no text is altered.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { compareEditions } from "@mihrab/quran";
import { loadQuranDataset } from "@mihrab/quran/node";
import { normalizeArabic } from "@mihrab/search";

const dir = process.argv.slice(2).find((a) => a !== "--");
if (!dir) throw new Error("usage: pnpm review:tanzil -- <staging dir>");

const unescape = (v: string) =>
  v
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

/** Exact attribute values (no trimming or normalisation), so the comparison sees the bytes as published. */
function readTanzil(file: string) {
  const raw = readFileSync(join(dir!, file));
  const text = raw.toString("utf8");
  const texts = new Map<string, string>();
  const bismillah = new Map<string, string>();
  let sura = "";
  for (const m of text.matchAll(
    /<sura index="(\d+)"|<aya index="(\d+)" text="([^"]*)"(?: bismillah="([^"]*)")?/g,
  )) {
    if (m[1]) sura = m[1];
    else {
      texts.set(`${sura}:${m[2]}`, unescape(m[3]!));
      if (m[4]) bismillah.set(sura, unescape(m[4]));
    }
  }
  const notice = text.match(/Tanzil Quran Text \(([^)]+)\)/)?.[1] ?? "unknown";
  return { texts, bismillah, notice, sha256: createHash("sha256").update(raw).digest("hex") };
}

const cp = (s: string) =>
  [...s].map((c) => `U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}`);
function histogram(m: ReadonlyMap<string, string>) {
  const h = new Map<string, number>();
  for (const t of m.values()) for (const c of cp(t)) h.set(c, (h.get(c) ?? 0) + 1);
  return h;
}
const NAMES: Record<string, string> = {
  "U+0640": "tatweel",
  "U+0670": "superscript alef",
  "U+0020": "space",
  "U+06E1": "small high dotless head of khah (sukun)",
  "U+0652": "sukun",
  "U+06DE": "rub el hizb",
  "U+06E9": "sajdah sign",
  "U+0621": "hamza",
  "U+0623": "alef with hamza above",
  "U+0625": "alef with hamza below",
  "U+0622": "alef with madda",
  "U+0624": "waw with hamza",
  "U+0626": "yeh with hamza",
  "U+0649": "alef maksura",
  "U+064A": "yeh",
};

type Classes = [string, (s: string) => string][];
const ch = (...codes: number[]) => new RegExp(`[${String.fromCodePoint(...codes)}]`, "g");
const UTHMANI_CLASSES: Classes = [
  ["leading/trailing spaces", (s) => s.trim()],
  ["tatweel before superscript alef (U+0640)", (s) => s.replace(ch(0x0640), "")],
  [
    "rub el hizb sign at quarter starts (U+06DE)",
    (s) => s.replace(new RegExp(`${String.fromCodePoint(0x06de)}\\s*`, "g"), "").trim(),
  ],
];
const SIMPLE_CLASSES: Classes = [
  [
    "Quranic pause and sajdah marks (U+06D6-U+06DC, U+06E9)",
    (s) =>
      s.replace(
        new RegExp(
          `\\s*[${String.fromCodePoint(0x06d6)}-${String.fromCodePoint(0x06dc)}${String.fromCodePoint(0x06e9)}]`,
          "g",
        ),
        "",
      ),
  ],
  [
    "hamza on alef written as bare alef",
    (s) => s.replace(ch(0x0622, 0x0623, 0x0625), String.fromCodePoint(0x0627)),
  ],
  ["spaces", (s) => s.replace(/\s+/g, " ").trim()],
];

function compare(label: string, current: Map<string, string>, tanzil: Map<string, string>, classes: Classes) {
  const result = compareEditions(current, tanzil, 8);
  const explained: Record<string, number> = {};
  let rest = result.changed.map((c) => c.key);
  let fns: ((s: string) => string)[] = [];
  for (const [name, f] of classes) {
    fns = [...fns, f];
    const norm = (s: string) => fns.reduce((acc, g) => g(acc), s);
    const still = rest.filter((k) => norm(current.get(k)!) !== norm(tanzil.get(k)!));
    explained[name] = rest.length - still.length;
    rest = still;
  }
  const hc = histogram(current);
  const ht = histogram(tanzil);
  const codepoints = [...new Set([...hc.keys(), ...ht.keys()])]
    .map((c) => ({ codepoint: c, name: NAMES[c] ?? "", current: hc.get(c) ?? 0, tanzil: ht.get(c) ?? 0 }))
    .filter((r) => r.current !== r.tanzil)
    .sort((a, b) => Math.abs(b.current - b.tanzil) - Math.abs(a.current - a.tanzil));
  const remaining = result.changed.filter((c) => rest.includes(c.key));
  return {
    label,
    compared: result.compared,
    identical: result.compared - result.changed.length,
    different: result.changed.length,
    explained,
    unexplained: remaining.length,
    codepoints,
    examples: remaining.slice(0, 25).map((c) => ({ key: c.key, at: c.at, current: c.a, tanzil: c.b })),
    unexplainedKeys: remaining.map((c) => c.key),
  };
}

const ds = loadQuranDataset();
const cur = (field: "textUthmani" | "textSimple") => new Map(ds.ayahs.map((a) => [a.key, a[field]]));
const tu = readTanzil("uthmani.xml");
const ts = readTanzil("simple-clean.xml");
const report = {
  generatedAt: new Date().toISOString(),
  note: "Read-only. Facts about character differences only; which text is correct is a scholarly question.",
  tanzil: {
    uthmani: {
      file: "uthmani.xml",
      version: tu.notice,
      sha256: tu.sha256,
      verses: tu.texts.size,
      basmalaSeparate: tu.bismillah.size,
    },
    simpleClean: { file: "simple-clean.xml", version: ts.notice, sha256: ts.sha256, verses: ts.texts.size },
  },
  uthmani: compare("Quran.com text_uthmani vs Tanzil uthmani", cur("textUthmani"), tu.texts, UTHMANI_CLASSES),
  simple: compare(
    "Quran.com text_imlaei_simple vs Tanzil simple-clean",
    cur("textSimple"),
    ts.texts,
    SIMPLE_CLASSES,
  ),
  searchIndex: (() => {
    const a = cur("textSimple");
    const same = [...a.keys()].filter(
      (k) => normalizeArabic(a.get(k)!) === normalizeArabic(ts.texts.get(k) ?? ""),
    ).length;
    return {
      note: "Would the derived search index change if built from Tanzil simple-clean?",
      identicalAfterNormalize: same,
      of: a.size,
    };
  })(),
};
const out = resolve(import.meta.dirname, "../../reports/review");
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "tanzil-compare.json"), JSON.stringify(report, null, 2) + "\n");
console.log("search index:", report.searchIndex);
for (const r of [report.uthmani, report.simple]) {
  console.log(`\n${r.label}: ${r.compared} compared, ${r.identical} identical, ${r.different} different`);
  console.log("  explained:", r.explained, "unexplained:", r.unexplained);
  console.log(
    "  code points (current vs tanzil):",
    r.codepoints
      .slice(0, 12)
      .map((c) => `${c.codepoint} ${c.name} ${c.current}/${c.tanzil}`)
      .join("; "),
  );
  for (const e of r.examples.slice(0, 6))
    console.log(`  ${e.key} @${e.at}\n    current: ${e.current}\n    tanzil:  ${e.tanzil}`);
}
