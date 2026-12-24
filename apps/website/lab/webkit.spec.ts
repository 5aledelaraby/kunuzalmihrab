import { expect, test, type Page } from "@playwright/test";
const IKHLAS = "قل هو الله أحد الله الصمد لم يلد ولم يولد ولم يكن له كفوا أحد".split(" ");

/** A microphone made of a tone that rises and falls like syllables, with a pause now and then. */
async function mic(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    const lab = { open: 0, max: 0, asked: 0, log: [] as string[] };
    w.lab = lab;
    const get = async () => {
      lab.asked++;
      const AC = window.AudioContext;
      const ctx = new AC();
      await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 300))]);
      lab.log.push("ctx " + ctx.state);
      const osc = ctx.createOscillator();
      osc.frequency.value = 220;
      const g = ctx.createGain();
      g.gain.value = 0;
      const t = ctx.currentTime;
      for (let i = 0; i < 400; i++) {
        const quiet = i % 12 > 9;
        g.gain.linearRampToValueAtTime(quiet ? 0.0005 : i % 2 ? 0.35 : 0.12, t + 0.1 + i * 0.25);
      }
      const d = ctx.createMediaStreamDestination();
      osc.connect(g).connect(d);
      osc.start();
      lab.max = Math.max(lab.max, ++lab.open);
      for (const track of d.stream.getTracks()) {
        const stop = track.stop.bind(track);
        let done = false;
        track.stop = () => {
          if (!done) lab.open--;
          done = true;
          stop();
          void ctx.close();
        };
      }
      return d.stream;
    };
    MediaDevices.prototype.getUserMedia = get;
  });
}
async function shot(page: Page, name: string) {
  const b = await page.screenshot({ type: "jpeg", quality: 55, scale: "css" });
  console.log(`SHOT ${name} ${b.toString("base64")}`);
}
const state = (page: Page) => page.evaluate(() => JSON.stringify((window as unknown as { lab: unknown }).lab));

test("what this WebKit has", async ({ page }) => {
  await page.goto("/ar/hifz");
  console.log(
    await page.evaluate(() =>
      JSON.stringify({
        ua: navigator.userAgent,
        touch: navigator.maxTouchPoints,
        md: !!navigator.mediaDevices,
        gum: !!navigator.mediaDevices?.getUserMedia,
        mr: typeof MediaRecorder,
        ac: typeof AudioContext,
        wk: typeof AudioWorkletNode,
        sr: typeof (window as unknown as Record<string, unknown>).webkitSpeechRecognition,
      }),
    ),
  );
});

test("the AI follows a recitation in WebKit", async ({ page }) => {
  test.setTimeout(80_000);
  page.on("pageerror", (e) => console.log("pageerror", String(e)));
  page.on("console", (m) => m.type() !== "log" && console.log(m.type(), m.text()));
  await mic(page);
  const words = [...IKHLAS];
  let calls = 0;
  await page.route("**/recite", (route) => {
    calls++;
    const w = words.splice(0, 4);
    return route.fulfill({
      json: { text: w.join(" "), speech: 2, words: w.map((x, i) => [x, 0.1 + i * 0.2, 0.25 + i * 0.2]) },
    });
  });
  await page.goto("/ar/hifz");
  await shot(page, "1-learn");
  await page.selectOption("[data-surah]", "112");
  await page.click('[data-tab="test"]');
  await shot(page, "2-test");
  await page.click("[data-start-test]");
  await page.waitForTimeout(1200);
  await shot(page, "3-open");
  await page.click("[data-live-mic]");
  await page.waitForTimeout(100);
  await shot(page, "4-opening");
  await page.waitForTimeout(4000);
  console.log(await state(page), "calls", calls, await page.locator("[data-live-label]").textContent(), "|", await page.locator("[data-live-status]").textContent());
  await shot(page, "5-listening");
  await page.locator("[data-live-pause]").dispatchEvent("click");
  await page.waitForTimeout(500);
  await shot(page, "6-paused");
  console.log(await state(page));
  await page.locator("[data-live-pause]").dispatchEvent("click");
  await expect(page.locator("[data-result-score]")).toContainText("من ٤", { timeout: 40_000 });
  await page.waitForTimeout(500);
  await shot(page, "7-result");
  console.log(await state(page), "calls", calls, await page.locator("[data-result-score]").textContent());
});

test("quota and error lines on a phone", async ({ page }) => {
  await mic(page);
  await page.route("**/recite", (r) => r.fulfill({ status: 503, json: { error: "quota" } }));
  await page.goto("/ar/hifz");
  await page.selectOption("[data-surah]", "112");
  await page.click('[data-tab="test"]');
  await page.click("[data-start-test]");
  await page.waitForTimeout(800);
  await page.click("[data-live-mic]");
  await expect(page.locator("[data-live-status]")).toContainText("حد اليوم", { timeout: 20_000 });
  await shot(page, "8-quota");
});

test("dark, a recitation left and taken up again", async ({ page }) => {
  await mic(page);
  const words = IKHLAS.slice(0, 6);
  await page.route("**/recite", (route) => {
    const w = words.splice(0, 6);
    return route.fulfill({ json: { text: w.join(" "), speech: 2, words: w.map((x, i) => [x, 0.1 + i * 0.2, 0.25 + i * 0.2]) } });
  });
  await page.goto("/ar/hifz");
  await page.selectOption("[data-surah]", "112");
  await page.click('[data-tab="test"]');
  await page.click("[data-start-test]");
  await page.waitForTimeout(800);
  await page.click("[data-live-mic]");
  await expect(page.locator("[data-live-text] .hz-ok")).toHaveCount(6, { timeout: 20_000 });
  await page.reload();
  await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
  await expect(page.locator("[data-live-status]")).toContainText("توقفت");
  await page.locator("[data-live]").scrollIntoViewIfNeeded();
  await shot(page, "9-kept-dark");
  // Sound of the reciter after the microphone.
  await page.locator('[data-tab="learn"]').dispatchEvent("click");
  await page.locator("[data-play]").dispatchEvent("click");
  await page.waitForTimeout(2500);
  await shot(page, "10-learn-play");
  console.log("play", await page.locator("[data-play]").textContent(), await page.locator("[data-count]").textContent());
});
