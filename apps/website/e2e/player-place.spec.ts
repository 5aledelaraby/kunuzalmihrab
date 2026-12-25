/**
 * The player at a chosen place: «listen from here» on an ayah, and another reciter, while the surah
 * already plays (the file is loaded, so the browser tells the player nothing new about it).
 */
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { expandPlayer } from "./helpers";

// The service worker answers for saved surahs; here the test does.
test.use({ serviceWorkers: "block" });

const DEFAULT = 123;
const tone = readFileSync(new URL("./fixtures/tone-30s.mp3", import.meta.url));
/** Seven ayahs of `len` ms each, the first one at `from` ms. */
const timing = (len: number, from = 0) => ({
  ayahs: Array.from({ length: 7 }, (_, i) => ({
    ayah: i + 1,
    start: from + i * len,
    end: from + (i + 1) * len,
  })),
});

/** 30 seconds of sound for every recitation, in byte ranges like the real servers, so it can seek. */
async function sound(page: Page) {
  await page.route(/\.mp3$/, (r) => {
    const m = /bytes=(\d+)-(\d*)/.exec(r.request().headers()["range"] ?? "");
    const headers = { "content-type": "audio/mpeg", "accept-ranges": "bytes" };
    if (!m) return r.fulfill({ body: tone, headers });
    const start = Number(m[1]);
    const end = Math.min(m[2] ? Number(m[2]) : tone.length - 1, tone.length - 1);
    return r.fulfill({
      status: 206,
      body: tone.subarray(start, end + 1),
      headers: { ...headers, "content-range": `bytes ${start}-${end}/${tone.length}` },
    });
  });
  await page.route("**/audio-timing/**", (r) => r.fulfill({ status: 404, body: "" }));
  await page.route(`**/audio-timing/${DEFAULT}/1.json`, (r) => r.fulfill({ json: timing(4000) }));
}

const at = (page: Page) => page.getByTestId("audio").evaluate((a: HTMLAudioElement) => a.currentTime);
const seek = (page: Page, s: number) =>
  page.getByTestId("audio").evaluate((a: HTMLAudioElement, to) => void (a.currentTime = to), s);

/** Playing, and really moving, from second `from` (a few seconds of a slow machine allowed). */
async function playsFrom(page: Page, from: number, within = 3) {
  await expect
    .poll(async () => {
      const t = await at(page);
      return t >= from - 0.1 && t < from + within;
    })
    .toBe(true);
  await expect(page.locator(".player")).toHaveAttribute("data-status", "playing");
  await expect(page.locator(".player-status")).toHaveCount(0);
  const before = await at(page);
  await expect.poll(() => at(page)).toBeGreaterThan(before);
  await expect(page.locator(".player")).toHaveAttribute("data-status", "playing");
}

async function open(page: Page) {
  await sound(page);
  await page.goto("/ar/quran/1");
}
const listen = (page: Page, ayah: number) => page.locator(`[data-play-ayah="1:${ayah}"]`).click();
async function play(page: Page) {
  await page.locator("[data-play-surah]").click();
  await expect(page.locator(".player")).toHaveAttribute("data-status", "playing");
}
const toggle = (page: Page) => page.getByTestId("player-toggle").click();

/** Another reciter from the player's own options (the last group: the Quran.com ones need https). */
async function choose(page: Page, reciter: string) {
  await expandPlayer(page);
  await page.locator(".player-sheet .sheet-link").click();
  await page
    .locator(".player-sheet .rec-group")
    .last()
    .locator(".rec", { hasText: reciter })
    .and(page.locator(":not([aria-current])"))
    .first()
    .click();
  await expect(page.locator(".player-sheet")).toBeHidden();
}

test("listen from an ayah while the surah plays moves to it: forward, back, the first, the same again", async ({
  page,
}) => {
  await open(page);
  await play(page);
  await listen(page, 5);
  await playsFrom(page, 16);
  await listen(page, 1);
  await playsFrom(page, 0);
  await listen(page, 3);
  await playsFrom(page, 8);
  await seek(page, 11.5);
  await listen(page, 3);
  await playsFrom(page, 8);
});

test("listen from an ayah while the player is paused starts at that ayah", async ({ page }) => {
  await open(page);
  await play(page);
  await seek(page, 20);
  await toggle(page);
  await expect(page.locator(".player")).toHaveAttribute("data-status", "paused");
  await listen(page, 3);
  await playsFrom(page, 8);
  await toggle(page);
  await expect(page.locator(".player")).toHaveAttribute("data-status", "paused");
  await listen(page, 1);
  await playsFrom(page, 0);
});

test("of several quick taps the last one counts", async ({ page }) => {
  await open(page);
  // The timing of the ayahs is still on its way while the reader taps.
  await page.route(`**/audio-timing/${DEFAULT}/1.json`, async (r) => {
    await new Promise((done) => setTimeout(done, 2500));
    await r.fulfill({ json: timing(4000) }).catch(() => undefined);
  });
  await play(page);
  await listen(page, 7);
  await listen(page, 5);
  await listen(page, 2);
  await playsFrom(page, 4, 4);
  await page.waitForTimeout(1500);
  expect(await at(page)).toBeLessThan(12);
  await expect(page.locator(".player")).toHaveAttribute("data-status", "playing");
});

test("a recitation without ayah timing says so and starts the surah again", async ({ page }) => {
  await open(page);
  await page.route(`**/audio-timing/${DEFAULT}/1.json`, (r) => r.fulfill({ status: 404, body: "" }));
  await play(page);
  await seek(page, 15);
  await listen(page, 4);
  await expect(page.locator(".player-toast")).toContainText("لا يتوفر توقيت الآيات");
  await playsFrom(page, 0);
});

test("listen from an ayah of the mushaf while the surah plays", async ({ page }) => {
  await sound(page);
  await page.route(`**/audio-timing/${DEFAULT}/112.json`, (r) => r.fulfill({ json: timing(4000) }));
  await page.route("**/qf/verses/by_page/604**", (r) =>
    r.fulfill({
      json: {
        verses: [1, 2, 3, 4].map((v) => ({
          verse_key: `112:${v}`,
          words: [
            {
              page_number: 604,
              line_number: 2 + v,
              position: 1,
              char_type_name: "word",
              code_v2: "ا",
              text_qpc_hafs: "ا",
            },
          ],
        })),
      },
    }),
  );
  await page.goto("/ar/quran/112");
  await page.locator("[data-view-switch] [data-view=mushaf]:visible").first().click();
  await play(page);
  const from = async (ayah: number) => {
    await page.locator(`.mw[data-key='112:${ayah}']`).click();
    await page.locator("[data-bar-play]").click();
  };
  await from(3);
  await playsFrom(page, 8);
  await from(1);
  await playsFrom(page, 0);
});

test("another reciter from the player's options goes on at the same ayah, and ayahs still answer", async ({
  page,
}) => {
  await open(page);
  // Every other recitation is slower to begin, so that the same ayah is at another second.
  await page.route(/\/audio-timing\/(?!123\/)\d+\/1\.json$/, (r) => r.fulfill({ json: timing(3000, 6000) }));
  await play(page);
  const audio = page.getByTestId("audio");
  let src = await audio.evaluate((a: HTMLAudioElement) => a.src);
  await seek(page, 16);
  await playsFrom(page, 16);
  // The clock ticks at every moment of the change, also while the first file still runs.
  await audio.evaluate((a) => void setInterval(() => a.dispatchEvent(new Event("timeupdate")), 1));
  for (const reciter of ["محمود خليل الحصري", "ماهر المعيقلي"]) {
    await expect(page.locator(".player .pa-chip")).toHaveText(/[٥٦]/);
    await choose(page, reciter);
    await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => a.src)).not.toBe(src);
    src = await audio.evaluate((a: HTMLAudioElement) => a.src);
    await expect(page.locator(".player .pr-sub")).toContainText(reciter);
    await playsFrom(page, 18, 6);
  }
  await listen(page, 2);
  await playsFrom(page, 9);
});

test("a second reciter chosen before the first one's file arrives keeps the place", async ({ page }) => {
  await open(page);
  await page.route(/\/audio-timing\/(?!123\/)\d+\/1\.json$/, (r) => r.fulfill({ json: timing(3000, 6000) }));
  await play(page);
  await seek(page, 16);
  await playsFrom(page, 16);
  const audio = page.getByTestId("audio");
  const src = await audio.evaluate((a: HTMLAudioElement) => a.src);
  await page.route(/\.mp3$/, () => undefined); // no answer
  await choose(page, "محمود خليل الحصري");
  await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => a.src)).not.toBe(src);
  await sound(page);
  await page.route(/\/audio-timing\/(?!123\/)\d+\/1\.json$/, (r) => r.fulfill({ json: timing(3000, 6000) }));
  await choose(page, "ماهر المعيقلي");
  await expect(page.locator(".player .pr-sub")).toContainText("ماهر المعيقلي");
  await playsFrom(page, 18, 6);
});

test("«listen» on the surah that already plays lets it go on", async ({ page }) => {
  await open(page);
  await play(page);
  await seek(page, 10);
  await page.locator("[data-play-surah]").click();
  await page.waitForTimeout(500);
  await playsFrom(page, 10, 6);
});

test("after a reload: an ayah starts at its place, and play goes on from the saved one", async ({ page }) => {
  await open(page);
  await play(page);
  await seek(page, 14);
  const leave = () => page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await leave();
  await page.reload();
  await expect(page.locator(".player")).toHaveAttribute("data-status", "paused");
  await toggle(page);
  await playsFrom(page, 14);
  await leave();
  await page.reload();
  await expect(page.locator(".player")).toHaveAttribute("data-status", "paused");
  await listen(page, 1);
  await playsFrom(page, 0);
});

test("a surah saved on the device: pause and play go on from the same point, and ayahs answer", async ({
  page,
}) => {
  await open(page);
  await page.evaluate(async (id) => {
    const cache = await caches.open("kunuz-audio");
    await cache.put(`/offline-audio/${id}/1.mp3`, new Response("saved"));
    localStorage.setItem("kunuz:v1:downloads", JSON.stringify([`${id}:1`]));
  }, DEFAULT);
  await play(page);
  expect(await page.getByTestId("audio").evaluate((a: HTMLAudioElement) => a.src)).toContain(
    "/offline-audio/",
  );
  await seek(page, 16);
  await playsFrom(page, 16);
  await toggle(page);
  await expect(page.locator(".player")).toHaveAttribute("data-status", "paused");
  await page.waitForTimeout(300);
  await toggle(page);
  await playsFrom(page, 16, 5);
  await listen(page, 1);
  await playsFrom(page, 0);
});

test("the memorization repeat starts at its ayah while the surah plays, and repeats it", async ({ page }) => {
  await open(page);
  await play(page);
  await seek(page, 22);
  await page.locator("[data-memo] > summary").click();
  const form = page.locator("[data-memo-form]");
  await form.locator("[name=from]").fill("2");
  await form.locator("[name=to]").fill("2");
  await form.locator("[name=each]").selectOption("5");
  await form.locator("[type=submit]").click();
  await playsFrom(page, 4, 4);
  await seek(page, 7.5);
  await playsFrom(page, 4);
});

test("at the end of the file: repeat plays it again, otherwise the next surah begins", async ({ page }) => {
  await open(page);
  await play(page);
  await expandPlayer(page);
  await page.locator(".chip[data-repeat='one']").click();
  await seek(page, 29);
  await playsFrom(page, 0);
  await expect(page.getByTestId("player-title")).toContainText("الفاتحة");
  await page.locator(".chip[data-repeat='off']").click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".player-sheet")).toBeHidden();
  await seek(page, 29);
  await expect(page.getByTestId("player-title")).toContainText("البقرة");
  await playsFrom(page, 0, 12);
});
