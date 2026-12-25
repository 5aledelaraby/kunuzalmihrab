import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
test.use({ serviceWorkers: "block" });
const tone = readFileSync(new URL("./fixtures/tone-30s.mp3", import.meta.url));
const timing = { ayahs: Array.from({ length: 7 }, (_, i) => ({ ayah: i + 1, start: i * 4000, end: (i + 1) * 4000 })) };
const DESKTOP = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15";
const card = (page: Page) =>
  page.evaluate(() => {
    const m = navigator.mediaSession?.metadata;
    return `${document.querySelector(".player")?.getAttribute("data-status")} t=${document.querySelector("audio")!.currentTime.toFixed(1)} card=[${m?.title} | ${m?.artist} | ${m?.album}] bar=[${document.querySelector("[data-testid=player-title]")?.textContent}]`;
  });
for (const [kind, ua] of [["own", undefined], ["taken for a computer", DESKTOP]] as const)
  test.describe(kind, () => {
    if (ua) test.use({ userAgent: ua });
    test(`names on the card: ${kind}`, async ({ page }, info) => {
      const say = async (w: string) => {
        await page.waitForTimeout(900);
        console.log(`CARD ${info.project.name} ${kind} :: ${w} :: ${await card(page)}`);
      };
      await page.route(/\.mp3$/, (r) => {
        const m = /bytes=(\d+)-(\d*)/.exec(r.request().headers()["range"] ?? "");
        const headers = { "content-type": "audio/mpeg", "accept-ranges": "bytes" };
        if (!m) return r.fulfill({ body: tone, headers });
        const s = Number(m[1]);
        const e = Math.min(m[2] ? Number(m[2]) : tone.length - 1, tone.length - 1);
        return r.fulfill({ status: 206, body: tone.subarray(s, e + 1), headers: { ...headers, "content-range": `bytes ${s}-${e}/${tone.length}` } });
      });
      await page.route("**/audio-timing/**", (r) => r.fulfill({ json: timing }));
      await page.goto("/ar/quran/1");
      await page.locator("[data-play-surah]").click();
      await expect(page.locator(".player")).toHaveAttribute("data-status", "playing");
      await say("play");
      await page.locator('[data-play-ayah="1:5"]').click();
      await say("listen from ayah 5");
      await page.getByTestId("player-toggle").click();
      await say("pause");
      await page.getByTestId("player-toggle").click();
      await say("play again");
      await page.evaluate(() => {
        const n = document.querySelector<HTMLElement>('[data-play-surah]')!.cloneNode(true) as HTMLElement;
        n.dataset.playSurah = "2"; n.id = "zz"; document.body.append(n); n.click();
      });
      await page.waitForTimeout(4000);
      await say("another surah");
      await page.evaluate(() => {
        const n = document.createElement("button");
        n.dataset.playRecitation = "118"; n.dataset.playSurah = "2"; document.body.append(n); n.click();
      });
      await say("another reciter");
      await page.locator('a[href="/ar/quran"]').first().evaluate((a: HTMLElement) => a.click());
      await page.waitForTimeout(3000);
      await say("another page");
    });
  });
