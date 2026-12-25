import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

// The art on shared pictures and videos: a name that no longer exists only leaves a gap in the picture.
test("the art that shared pictures and videos draw is on the site", async ({ request }) => {
  for (const file of ["share-card.ts", "media-studio.ts"]) {
    const code = readFileSync(new URL(`../src/scripts/${file}`, import.meta.url), "utf8");
    const paths = [...code.matchAll(/"(\/brand\/[^"]+)"/g)].map((m) => m[1]!);
    expect(paths.length).toBeGreaterThan(1);
    for (const path of paths) {
      const answer = await request.get(path);
      expect(answer.status(), path).toBe(200);
      expect(answer.headers()["content-type"], path).toContain("image/");
    }
  }
});
