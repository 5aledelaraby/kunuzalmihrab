import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
export const D = { a: "/tmp/a/dist", b: "/tmp/b/dist" };
const first = (dir, skip = []) => readdirSync(`${D.a}/${dir}`).filter((f) => f.endsWith(".html") && !skip.includes(f)).sort((x, y) => x.localeCompare(y, "en", { numeric: true }))[0].replace(".html", "");
export function pages(kind) {
  const col = readdirSync(`${D.a}/ar/hadith`).filter((f) => statSync(`${D.a}/ar/hadith/${f}`).isDirectory()).sort()[0];
  const m = { HADITH_COLLECTION: () => `/ar/hadith/${col}`, HADITH_BOOK: () => `/ar/hadith/${col}/${first(`ar/hadith/${col}`)}`, ENC_TOPIC: () => `/ar/encyclopedia/${first("ar/encyclopedia", ["tafsir.html"])}`, RECITER: () => `/ar/reciters/${first("ar/reciters")}`, STORY: () => `/ar/stories/${first("ar/stories")}` };
  const own = JSON.parse(readFileSync("lab/run.json", "utf8"))[kind];
  return (own ?? JSON.parse(readFileSync("lab/pages.json", "utf8"))[kind]).map((p) => m[p]?.() ?? p);
}
export const versions = () => [["a", "https://localhost:4443"], ...(existsSync(D.b) ? [["b", "https://localhost:4444"]] : [])];
export const part = (list) => list.filter((_, i) => i % Number(process.env.PARTS) === Number(process.env.PART));
