import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(resolve(import.meta.dirname, "../..", path), "utf8");
const only = (text: string, pattern: RegExp, where: string) => {
  const found = [...text.matchAll(new RegExp(pattern, "g"))].map((m) => m[1]);
  expect(found.length, `${where} sets the switch once`).toBe(1);
  return found[0];
};

/** The licence gate is switched in four places. One left behind would show pages whose search or API is empty. */
describe("licence gate in production", () => {
  const api = read("apps/api/wrangler.production.jsonc");
  const switches = {
    "tools/deploy/cloudflare-build.sh": only(
      read("tools/deploy/cloudflare-build.sh"),
      /MIHRAB_PUBLISH_PENDING=(\w+)/,
      "cloudflare-build.sh",
    ),
    ".github/workflows/deploy-production.yml": only(
      read(".github/workflows/deploy-production.yml"),
      /MIHRAB_PUBLISH_PENDING: "(\w+)"/,
      "deploy-production.yml",
    ),
    ALLOW_UNVERIFIED_LICENSES: only(api, /"ALLOW_UNVERIFIED_LICENSES": "(\w+)"/, "wrangler.production.jsonc"),
    PUBLISH_PENDING_IN_PRODUCTION: only(
      api,
      /"PUBLISH_PENDING_IN_PRODUCTION": "(\w+)"/,
      "wrangler.production.jsonc",
    ),
  };

  it("is on or off everywhere at once", () => {
    expect(new Set(Object.values(switches)).size, JSON.stringify(switches)).toBe(1);
  });

  it("is described as it is in docs/licence-gate.md", () => {
    const off = switches["PUBLISH_PENDING_IN_PRODUCTION"] === "true";
    const doc = read("docs/licence-gate.md");
    expect(doc.includes("**Production runs with the licence gate switched off.**")).toBe(off);
    const sources = ["data/quran/manifest.json", "data/reciters/manifest.json"].flatMap(
      (f) => (JSON.parse(read(f)) as { sources: { id: string; licenseStatus: string }[] }).sources,
    );
    for (const s of sources)
      expect(doc, `${s.id} is ${s.licenseStatus}`).toMatch(
        new RegExp(`\\| \`${s.id}\` +\\|[^\\n]*\\| \`${s.licenseStatus}\` \\|`),
      );
  });
});
