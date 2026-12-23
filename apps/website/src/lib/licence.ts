import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { displayAllowed, licenceWarnings, readLicenceRegister } from "@mihrab/content";

/**
 * Build-time view of the licence register (data/licence-register.json).
 *
 * The register is what a person actually checked against the published terms, so the build obeys
 * it instead of the source's own `licenseStatus`: a dataset the register marks "not_allowed" for
 * display is not shown, even while its source is still "pending". A missing register fails the
 * build, because then nothing would be gated at all.
 */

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
const REGISTER = join(DATA, "licence-register.json");

if (!existsSync(REGISTER))
  throw new Error(`No licence register at ${REGISTER}; refusing to build without the licence gate.`);

export const licenceRegister = readLicenceRegister(JSON.parse(readFileSync(REGISTER, "utf8")));

/** Dataset files the pages can show, named once so the gate and the pages cannot drift apart. */
export const LICENCE_FILES = {
  quranText: "data/quran/ayahs.json",
  translation: "data/quran/translation-en-saheeh.json",
  tafsir: "data/quran/tafsir-ar-muyassar.json",
  reciters: "data/reciters/reciters.json",
} as const;

/** True unless the register records that showing this file is not allowed. */
export const mayDisplay = (file: keyof typeof LICENCE_FILES): boolean =>
  displayAllowed(licenceRegister, LICENCE_FILES[file]).allowed;

/** Why a file is or is not shown, for the build log. */
export const displayReason = (file: keyof typeof LICENCE_FILES): string =>
  displayAllowed(licenceRegister, LICENCE_FILES[file]).why;

/** Everything the register forbids or has not settled: printed by the build so it stays visible. */
export const registerWarnings = (): string[] => licenceWarnings(licenceRegister);
