/**
 * Full-text comparison of Quran editions (sacred text integrity tool).
 *
 *   pnpm quran:compare <dirA> <dirB> [edition]   compare an edition between two dataset directories
 *   pnpm quran:compare <dir> --editions uthmani,simple   compare two editions' verse coverage in one dataset
 *
 * Prints every differing verse with the first differing code points, so invisible marks
 * (e.g. small high letters, tatweel) are visible to reviewers.
 */
import { compareEditions } from "@mihrab/quran";
import { editionTexts, loadQuranDataset } from "@mihrab/quran/node";

const [a, b, edition = "uthmani"] = process.argv.slice(2);
if (!a || !b) {
  console.error("usage: pnpm quran:compare <datasetDirA> <datasetDirB> [edition]");
  process.exit(2);
}
const left = loadQuranDataset(a);
const right = loadQuranDataset(b);
const result = compareEditions(editionTexts(left, edition), editionTexts(right, edition));
console.log(`Compared ${result.compared} verses of "${edition}".`);
if (result.onlyInA.length) console.log(`Only in A: ${result.onlyInA.join(", ")}`);
if (result.onlyInB.length) console.log(`Only in B: ${result.onlyInB.join(", ")}`);
for (const d of result.changed) {
  console.log(`\n${d.key} — first difference at code point ${d.at}`);
  console.log(`  A: …${d.a}…  [${d.codepointsA.join(" ")}]`);
  console.log(`  B: …${d.b}…  [${d.codepointsB.join(" ")}]`);
}
console.log(result.identical ? "\nIdentical." : `\n${result.changed.length} verse(s) differ.`);
process.exitCode = result.identical ? 0 : 1;
