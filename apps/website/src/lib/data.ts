/**
 * Build-time data access. Pages read the verified datasets in data/ (checksummed and
 * validated on load), so the static site never contains text that failed integrity checks.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { loadRecitersDataset } from "@mihrab/audio/node";
import { ReciterSchema, type Reciter } from "@mihrab/audio/dataset";
import { buildDivisionIndex, verifyQuranDataset, type Ayah, type Surah } from "@mihrab/quran";
import { loadQuranDataset } from "@mihrab/quran/node";

/** Repository root (holds pnpm-workspace.yaml); bundling moves files, so resolve from the working directory. */
function repoRoot(start = process.cwd()): string {
  let dir = start;
  while (!existsSync(join(dir, "pnpm-workspace.yaml"))) {
    const parent = dirname(dir);
    if (parent === dir) throw new Error("Could not find the repository root (pnpm-workspace.yaml)");
    dir = parent;
  }
  return dir;
}
const DATA = join(process.env.MIHRAB_DATA_DIR ?? repoRoot(), process.env.MIHRAB_DATA_DIR ? "" : "data");

const quran = loadQuranDataset(join(DATA, "quran"));
const issues = verifyQuranDataset(quran.surahs, quran.ayahs);
if (issues.length > 0)
  throw new Error(`Quran dataset failed integrity checks (${issues.length}); refusing to build.`);
const reciterData = loadRecitersDataset(join(DATA, "reciters"));

export const surahs: Surah[] = quran.surahs;
export const ayahs: Ayah[] = quran.ayahs;
export const manifest = quran.manifest;
export const recitersManifest = reciterData.manifest;
export const translation = quran.translations.find((t) => t.id === "en-saheeh") ?? null;

/** Al-Muyassar tafsir (King Fahd Complex), shown under each ayah on the Arabic site. */
function loadMuyassar(): { name: string; verses: Record<string, string> } | null {
  const file = join(DATA, "quran", "tafsir-ar-muyassar.json");
  if (!existsSync(file)) return null;
  const data = JSON.parse(readFileSync(file, "utf8")) as { name: string; verses: Record<string, string> };
  const missing = quran.ayahs.filter((a) => !data.verses[a.key]).length;
  if (missing > 0) throw new Error(`Tafsir al-Muyassar is missing ${missing} ayahs; refusing to build.`);
  return data;
}
export const muyassar = loadMuyassar();

export const surah = (n: number): Surah => {
  const s = surahs[n - 1];
  if (!s) throw new Error(`No surah ${n}`);
  return s;
};

const bySurah = new Map<number, Ayah[]>();
for (const a of ayahs) {
  const list = bySurah.get(a.surah) ?? [];
  list.push(a);
  bySurah.set(a.surah, list);
}
export const ayahsOfSurah = (n: number): Ayah[] => bySurah.get(n) ?? [];
export const ayahByKey = new Map(ayahs.map((a) => [a.key, a]));

export const juzIndex = buildDivisionIndex(ayahs, "juz");
export const hizbIndex = buildDivisionIndex(ayahs, "hizb");
export const rubIndex = buildDivisionIndex(ayahs, "rub");
export const pageIndex = buildDivisionIndex(ayahs, "page");

/** Bismillah shown above surahs that have it: taken from verse 1:1 of the dataset, never typed by hand. */
export const bismillah = ayahByKey.get("1:1")?.textUthmani ?? "";

/** First words of a verse (from the stored text) — used as labels in hizb/quarter indexes. */
export const openingWords = (key: string, words = 4) =>
  (ayahByKey.get(key)?.textUthmani ?? "").trim().split(/\s+/).slice(0, words).join(" ");

/**
 * Recitations the site hosts itself (data/reciters/local.json, files in public/audio/), each
 * published with the reciter's permission as recorded by the owner in data/licence-register.json.
 */
function loadLocalReciters(): Reciter[] {
  const file = join(DATA, "reciters", "local.json");
  if (!existsSync(file)) return [];
  const list = ReciterSchema.array().parse(JSON.parse(readFileSync(file, "utf8")));
  const taken = new Set(reciterData.reciters.map((r) => r.id));
  // 900000 and up belong to the Quran Foundation recitations (lib/qf-reciters.ts).
  const clash = list.find(
    (r) => taken.has(r.id) || r.id >= 900_000 || r.recitations.some((m) => m.id >= 900_000),
  );
  if (clash) throw new Error(`Local reciter id ${clash.id} is already used; refusing to build.`);
  return list;
}

export const reciters: Reciter[] = [...reciterData.reciters, ...loadLocalReciters()].sort((a, b) =>
  a.nameAr.localeCompare(b.nameAr, "ar"),
);
export const riwayat = reciterData.riwayat;
export const riwayahById = new Map(riwayat.map((r) => [r.id, r]));
export const reciterById = new Map(reciters.map((r) => [r.id, r]));

/**
 * Default recitation for "listen" buttons: Mishary Alafasy (MP3Quran id 123), Hafs, complete —
 * falling back to the first complete Hafs recitation if that is unavailable.
 */
export const defaultRecitation = (() => {
  const complete = (r: Reciter) => r.recitations.find((m) => m.riwayahId === 1 && m.surahs.length === 114);
  const preferred = reciterById.get(123);
  const pick = (preferred && complete(preferred)) ?? reciters.map(complete).find(Boolean);
  if (!pick) throw new Error("No complete Hafs recitation in dataset");
  return pick;
})();
