/**
 * The tools under an ayah speak every language of the site: each English text in their scripts has a
 * translation in every file of lib/ayah-tools-tr, and no file keeps a text that is no longer used.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = join(import.meta.dirname, "../../apps/website/src");
const dir = join(src, "lib/ayah-tools-tr");
const TEXT = /\btr\(\s*"(?:[^"\\]|\\.)*",\s*("(?:[^"\\]|\\.)*"),?\s*\)/g;
const used = new Set<string>();
for (const file of ["ayah-extras", "qid-notes", "qid-collections", "qr-actions"])
  for (const m of readFileSync(join(src, `scripts/${file}.ts`), "utf8").matchAll(TEXT))
    used.add(JSON.parse(m[1]!) as string);

describe("tools under an ayah", () => {
  const files = readdirSync(dir);
  it("has a file for each of the 17 other languages", () => {
    expect(files).toHaveLength(17);
    expect(used.size).toBeGreaterThan(40);
  });
  it.each(files)("%s has exactly the texts in use", (file) => {
    const words = JSON.parse(readFileSync(join(dir, file), "utf8")) as Record<string, string>;
    expect(Object.keys(words).sort()).toEqual([...used].sort());
    for (const [english, text] of Object.entries(words)) expect(text.trim(), english).not.toBe("");
  });
});
