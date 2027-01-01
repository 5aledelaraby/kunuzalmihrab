import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { LOCALES } from "../../packages/i18n/src/locales";

/** Every request to an address on this list counts towards the free plan's 100,000 a day. */
const config = readFileSync(resolve(import.meta.dirname, "../../apps/api/wrangler.production.jsonc"), "utf8");
const list = [
  .../"run_worker_first": \[([\s\S]*?)\n {4}\]/.exec(config)![1]!.matchAll(/^\s*"([^"]+)"/gm),
].map((m) => m[1]!);
const matches = (rule: string, path: string) =>
  new RegExp(`^${rule.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`).test(path);
/** As Cloudflare reads it: an exception ("!") wins over every rule. */
const runsWorker = (path: string) =>
  !list.some((r) => r.startsWith("!") && matches(r.slice(1), path)) &&
  list.some((r) => !r.startsWith("!") && matches(r, path));

describe("addresses that run the site worker", () => {
  it("pages that exist in every language are plain files", () => {
    for (const l of LOCALES)
      for (const page of [
        "",
        "/quran/2",
        "/quran/juz",
        "/quran/juz/30",
        "/hifz/guide",
        "/guides",
        "/guides/khatma-planner",
      ])
        expect(runsWorker(`/${l}${page}`), `/${l}${page}`).toBe(false);
  });
  it("the helpers and the redirects to the English page still run it", () => {
    for (const path of [
      "/",
      "/v1/health",
      "/qf/ayah-counts",
      "/t",
      "/recite",
      "/fr/quran/page/5",
      "/tr/hadith/bukhari/2",
    ])
      expect(runsWorker(path), path).toBe(true);
  });
});
