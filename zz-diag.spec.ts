import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
test.use({ serviceWorkers: "block" });
const tone = readFileSync(new URL("./fixtures/tone-30s.mp3", import.meta.url));
for (const path of ["/ar/quran/1", "/en/quran/2", "/ar/quran/juz/30", "/tr/quran/36"])
  test(`rest while the surah plays ${path}`, async ({ page }, info) => {
    await page.route(/\.mp3$/, (r) => {
      const m = /bytes=(\d+)-(\d*)/.exec(r.request().headers()["range"] ?? "");
      const headers = { "content-type": "audio/mpeg", "accept-ranges": "bytes" };
      if (!m) return r.fulfill({ body: tone, headers });
      const s = Number(m[1]);
      const e = Math.min(m[2] ? Number(m[2]) : tone.length - 1, tone.length - 1);
      return r.fulfill({ status: 206, body: tone.subarray(s, e + 1), headers: { ...headers, "content-range": `bytes ${s}-${e}/${tone.length}` } });
    });
    await page.route("**/audio-timing/**", (r) => r.fulfill({ status: 404, body: "" }));
    await page.goto(path);
    await page.waitForTimeout(800);
    const start = page.locator("[data-play-surah],[data-play-ayah]").first();
    await start.click();
    await expect(page.locator(".player")).toHaveAttribute("data-status", "playing");
    let bad = "";
    for (const y of [0, 140, 161, 165, 169, 173, 185, 160, 150, 125, 118, 112, 109, 104, 98, 60]) {
      await page.evaluate((to) => window.scrollTo(0, to), y);
      await page.waitForTimeout(150);
      const r = await page.evaluate(async () => {
        const bar = document.querySelector(".reader-bar")!;
        let last = "", n = -1;
        for (let i = 0; i < 25; i++) {
          await new Promise((q) => requestAnimationFrame(q));
          const now = `${Math.round(scrollY)}${bar.classList.contains("is-compact") ? "c" : "f"}`;
          if (now !== last) n++;
          last = now;
        }
        return `${n}:${last}:h${Math.round(bar.getBoundingClientRect().height)}`;
      });
      if (!r.startsWith("0:")) bad += ` ${y}`;
      console.log(`REST ${info.project.name} ${path} to=${y} ${r}`);
    }
    await expect(page.locator(".player")).toHaveAttribute("data-status", "playing");
    expect(bad).toBe("");
  });
