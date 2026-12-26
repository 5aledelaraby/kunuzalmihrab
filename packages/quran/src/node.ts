import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import {
  AyahSchema,
  QuranManifestSchema,
  SurahSchema,
  TranslationSchema,
  type Ayah,
  type QuranManifest,
  type Surah,
  type Translation,
} from "./schema";
import { correctSurahName } from "./names";

/** Repository-root data/quran directory. */
export const DEFAULT_QURAN_DIR = resolve(fileURLToPath(new URL(".", import.meta.url)), "../../../data/quran");

export interface QuranDataset {
  manifest: QuranManifest;
  surahs: Surah[];
  ayahs: Ayah[];
  translations: Translation[];
}

export const sha256 = (buf: Buffer | string) => createHash("sha256").update(buf).digest("hex");

/**
 * Load and validate the Quran dataset from disk. Throws when a file is missing,
 * fails its schema, or its checksum differs from the manifest (tampering / partial write).
 * The files are read as received; only the spelling of the surah names is corrected (names.ts).
 */
export function loadQuranDataset(dir: string = DEFAULT_QURAN_DIR): QuranDataset {
  const read = (name: string) => readFileSync(join(dir, name));
  const manifest = QuranManifestSchema.parse(JSON.parse(read("manifest.json").toString("utf8")));
  const translationFiles = manifest.editions
    .filter((e) => e.kind === "translation")
    .map((e) => `translation-${e.id}.json`);
  // A file the manifest does not list has no checksum, so a change in it would pass unseen.
  const listed = new Set(manifest.files.map((f) => f.path));
  for (const file of ["surahs.json", "ayahs.json", ...translationFiles])
    if (!listed.has(file)) throw new Error(`The manifest has no checksum for ${file}`);
  for (const f of manifest.files) {
    const actual = sha256(read(f.path));
    if (actual !== f.sha256)
      throw new Error(`Checksum mismatch for ${f.path}: manifest ${f.sha256}, file ${actual}`);
  }
  const surahs = z
    .array(SurahSchema)
    .parse(JSON.parse(read("surahs.json").toString("utf8")))
    .map((s) => ({ ...s, nameArabic: correctSurahName(s.number, s.nameArabic) }));
  const ayahs = z.array(AyahSchema).parse(JSON.parse(read("ayahs.json").toString("utf8")));
  const translations = translationFiles.map((file) =>
    TranslationSchema.parse(JSON.parse(read(file).toString("utf8"))),
  );
  return { manifest, surahs, ayahs, translations };
}

// ---------------------------------------------------------------------------
// Canonical lock: per-edition and per-surah checksums of sacred text.
// Any change to canonical text must be explicit (new edition version), never silent.
// ---------------------------------------------------------------------------

export interface EditionLock {
  version: number;
  sha256: string;
  verses: number;
  perSurah: Record<string, string>;
}
export interface CanonicalLock {
  lockVersion: 1;
  note: string;
  editions: Record<string, EditionLock>;
}

/** Text of an edition in mushaf order, keyed by verse. */
export function editionTexts(
  ds: Pick<QuranDataset, "ayahs" | "translations">,
  editionId: string,
): Map<string, string> {
  if (editionId === "uthmani") return new Map(ds.ayahs.map((a) => [a.key, a.textUthmani]));
  if (editionId === "simple") return new Map(ds.ayahs.map((a) => [a.key, a.textSimple]));
  const t = ds.translations.find((x) => x.id === editionId);
  if (!t) throw new Error(`unknown edition ${editionId}`);
  return new Map(ds.ayahs.map((a) => [a.key, t.verses[a.key] ?? ""]));
}

/** sha256 over "key\ttext\n" lines in mushaf order — deterministic and sensitive to every code point. */
export function textChecksum(texts: ReadonlyMap<string, string>, keys?: readonly string[]): string {
  const h = createHash("sha256");
  for (const k of keys ?? [...texts.keys()]) h.update(`${k}\t${texts.get(k) ?? ""}\n`);
  return h.digest("hex");
}

export function buildEditionLock(
  ds: Pick<QuranDataset, "ayahs" | "translations">,
  editionId: string,
  version: number,
): EditionLock {
  const texts = editionTexts(ds, editionId);
  const perSurah: Record<string, string> = {};
  for (let s = 1; s <= 114; s++)
    perSurah[String(s)] = textChecksum(
      texts,
      ds.ayahs.filter((a) => a.surah === s).map((a) => a.key),
    );
  return { version, sha256: textChecksum(texts), verses: texts.size, perSurah };
}

export const CANONICAL_LOCK_FILE = "canonical.lock.json";

export function readCanonicalLock(dir: string = DEFAULT_QURAN_DIR): CanonicalLock | null {
  try {
    return JSON.parse(readFileSync(join(dir, CANONICAL_LOCK_FILE), "utf8")) as CanonicalLock;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
}

/** Unexpected-change detection: every edition must be locked and match its lock byte-for-byte. */
export function checkCanonicalLock(
  ds: QuranDataset,
  lock: CanonicalLock,
): { code: string; message: string; ref?: string }[] {
  const issues: { code: string; message: string; ref?: string }[] = [];
  // An emptied lock, or an edition added without one, would otherwise protect nothing and still pass.
  for (const e of ds.manifest.editions)
    if (!lock.editions[e.id])
      issues.push({ code: "lock.edition-unlocked", message: `edition ${e.id} has no lock`, ref: e.id });
  for (const [editionId, locked] of Object.entries(lock.editions)) {
    const manifestEdition = ds.manifest.editions.find((e) => e.id === editionId);
    if (!manifestEdition) {
      issues.push({
        code: "lock.edition-missing",
        message: `locked edition ${editionId} is not in the dataset`,
      });
      continue;
    }
    if (manifestEdition.version !== locked.version)
      issues.push({
        code: "lock.version",
        message: `edition ${editionId} is version ${manifestEdition.version}, lock has ${locked.version}`,
      });
    const current = buildEditionLock(ds, editionId, manifestEdition.version);
    if (current.sha256 !== locked.sha256) {
      const surahs = Object.keys(locked.perSurah).filter((s) => locked.perSurah[s] !== current.perSurah[s]);
      issues.push({
        code: "lock.text-changed",
        message: `canonical text of ${editionId} changed in surah(s) ${surahs.join(", ")}`,
        ref: editionId,
      });
    }
  }
  return issues;
}
