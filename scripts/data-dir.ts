import { join, resolve } from "node:path";

/** The repository's own data folder: what CI, the build and the deploy check. */
const REPO_DATA = resolve(import.meta.dirname, "../data");

/**
 * The folder a gate checks: the repository's data, or the one named on the command line with
 * `--data <folder>`. Only the gates' own tests use that option, to hand each gate a damaged copy; it
 * is an argument and not an environment variable, so nothing set on a build machine can point a gate
 * somewhere else.
 */
export function dataDir(argv: readonly string[] = process.argv): string {
  const at = argv.indexOf("--data");
  if (at === -1) return REPO_DATA;
  const dir = argv[at + 1];
  if (!dir) throw new Error("--data needs a folder");
  return resolve(dir);
}

export const quranDir = (data: string) => join(data, "quran");
export const recitersDir = (data: string) => join(data, "reciters");
