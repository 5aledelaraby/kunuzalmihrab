/**
 * Live recitation that goes on: a stand-in for the browser's speech recognition behaves as the real
 * ones do (a round ends after a silence; on iPhone it does not, and only the first one hears, WebKit
 * bugs 326069 and 321436),
 * the speech-to-text endpoint is answered by the test, and the microphone is Chromium's fake one.
 * Whatever the order of presses, the buttons agree with each other and one microphone is open at most.
 */
import { expect, test, type Page } from "@playwright/test";
import { choose } from "./helpers";

const ARGS = ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"];
test.use({
  permissions: ["microphone"],
  launchOptions: {
    ...(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {}),
    args: ARGS,
  },
});

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1";
const IKHLAS = "قل هو الله أحد الله الصمد لم يلد ولم يولد ولم يكن له كفوا أحد".split(" ");
const FALAQ =
  "قل أعوذ برب الفلق من شر ما خلق ومن شر غاسق إذا وقب ومن شر النفاثات في العقد ومن شر حاسد إذا حسد".split(
    " ",
  );
const NAS =
  "قل أعوذ برب الناس ملك الناس إله الناس من شر الوسواس الخناس الذي يوسوس في صدور الناس من الجنة والناس".split(
    " ",
  );

interface Lab {
  rounds: number;
  /** Microphones open now (recognition or recording), and the most at once. */
  open: number;
  max: number;
  say(text: string): boolean;
}

/** Puts the stand-in in the page. `kind`: how its rounds behave. `silence`: when a round ends by itself. */
async function install(page: Page, kind: "chrome" | "iphone", silence = 1200) {
  await page.addInitScript(
    ({ kind, silence }) => {
      const lab: Lab = { rounds: 0, open: 0, max: 0, say: () => false };
      const opened = () => (lab.max = Math.max(lab.max, ++lab.open));
      (window as unknown as { lab: Lab }).lab = lab;
      type Rec = {
        on: boolean;
        deaf: boolean;
        results: unknown[];
        timer: number;
        onstart?: () => void;
        onresult?: (e: unknown) => void;
        onerror?: (e: { error: string }) => void;
        onend?: () => void;
      };
      let live: Rec | null = null;
      const hear = (r: Rec) => (live = r);
      const end = (r: Rec, error: string) => {
        if (!r.on) return;
        r.on = false;
        lab.open--;
        clearTimeout(r.timer);
        if (live === r) live = null;
        if (error) r.onerror?.({ error });
        r.onend?.();
      };
      const wait = (r: Rec) => {
        clearTimeout(r.timer);
        if (kind === "chrome") r.timer = window.setTimeout(() => end(r, ""), silence);
      };
      function Recognition(this: Rec) {
        this.on = false;
      }
      Recognition.prototype.start = function (this: Rec) {
        if (this.on) throw new DOMException("already started", "InvalidStateError");
        this.on = true;
        this.results = [];
        this.deaf = kind === "iphone" && lab.rounds > 0;
        lab.rounds++;
        opened();
        hear(this);
        setTimeout(() => {
          if (!this.on) return;
          this.onstart?.();
          wait(this);
        }, 20);
      };
      Recognition.prototype.stop = function (this: Rec) {
        setTimeout(() => end(this, ""), 20);
      };
      Recognition.prototype.abort = function (this: Rec) {
        setTimeout(() => end(this, "aborted"), 5);
      };
      lab.say = (text) => {
        const r = live;
        if (!r?.on || r.deaf) return false;
        r.results.push({ isFinal: true, length: 1, 0: { transcript: text } });
        r.onresult?.({ resultIndex: r.results.length - 1, results: r.results });
        wait(r);
        return true;
      };
      const w = window as unknown as Record<string, unknown>;
      w.SpeechRecognition = w.webkitSpeechRecognition = Recognition;
      const devices = navigator.mediaDevices;
      const ask = devices.getUserMedia.bind(devices);
      devices.getUserMedia = async (c) => {
        const s = await ask(c);
        opened();
        for (const t of s.getTracks()) {
          const stop = t.stop.bind(t);
          let stopped = false;
          t.stop = () => {
            if (!stopped) lab.open--;
            stopped = true;
            stop();
          };
        }
        return s;
      };
    },
    { kind, silence },
  );
}
const lab = (page: Page) =>
  page.evaluate(() => {
    const { rounds, open, max } = (window as unknown as { lab: Lab }).lab;
    return { rounds, open, max };
  });
/** Says these words once a round is listening. */
const say = (page: Page, words: string[]) =>
  expect
    .poll(() => page.evaluate((t) => (window as unknown as { lab: Lab }).lab.say(t), words.join(" ")))
    .toBe(true);
const ok = (page: Page) => page.locator("[data-live-text] .hz-ok");
const label = (page: Page) => page.locator("[data-live-label]");
const press = (page: Page, sel: string) => page.locator(sel).first().dispatchEvent("click");

async function open(page: Page, engine?: "ai" | "browser") {
  await page.goto("/ar/hifz");
  await choose(page, "[data-surah]", "112");
  await page.click('[data-tab="test"]');
  if (engine) await press(page, `[data-group=engine] [data-v=${engine}]`);
  await page.click("[data-start-test]");
  await expect(page.locator("[data-live-text] .hz-w")).toHaveCount(15);
}

test("recitation goes on through the silences that end the browser's recognition", async ({ page }) => {
  await install(page, "chrome");
  await open(page, "browser");
  await page.uncheck("[data-auto-next]");
  await page.click("[data-live-mic]");
  await expect(label(page)).toContainText("أسمعك");
  for (const [from, to] of [
    [0, 4],
    [4, 6],
    [6, 8],
    [8, 12],
  ] as const) {
    await say(page, IKHLAS.slice(from, to));
    await expect(ok(page)).toHaveCount(to);
    // Longer than a round lasts: another one is listening by then.
    await page.waitForTimeout(1700);
    await expect(label(page)).toContainText("أسمعك");
  }
  expect((await lab(page)).rounds).toBeGreaterThanOrEqual(4);
  await say(page, IKHLAS.slice(12));
  // The last word ends it, and nothing is left open.
  await expect(page.locator("[data-result-score]")).toContainText("الصحيح ٤ من ٤", { timeout: 15_000 });
  await expect.poll(async () => (await lab(page)).open).toBe(0);
  expect((await lab(page)).max).toBe(1);
  // Without going on by itself, the next surah is a press away.
  await expect(label(page)).toHaveText("سمّع مرة أخرى");
  await expect(page.locator("[data-next-passage]")).toContainText("الفلق");
  await page.click("[data-next-passage]");
  await expect(page.locator("[data-live-text] .hz-w")).toHaveCount(FALAQ.length);
  await expect(label(page)).toContainText("أسمعك");
  await say(page, FALAQ.slice(0, 4));
  await expect(ok(page)).toHaveCount(4);
});

test.describe("on iPhone", () => {
  test.use({ userAgent: IPHONE });

  /** The AI hears these words, a few with each part sent to it. */
  async function answer(page: Page, words: string[]) {
    await page.route("**/recite", (route) => {
      const w = words.splice(0, 5);
      return route.fulfill({
        json: { text: w.join(" "), speech: 2, words: w.map((x, i) => [x, 0.1 + i * 0.2, 0.25 + i * 0.2]) },
      });
    });
  }

  test("surah after surah without a press, all heard by the one round Safari hears", async ({ page }) => {
    let sent = 0;
    page.on("request", (r) => (sent += new URL(r.url()).pathname === "/recite" ? 1 : 0));
    await install(page, "iphone");
    await open(page);
    await expect(page.locator("[data-group=engine] [data-v=browser]")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.click("[data-live-mic]");
    for (const [n, words] of [IKHLAS, FALAQ, NAS].entries()) {
      await expect(page.locator("[data-surah]")).toHaveValue(String(112 + n));
      await expect(page.locator("[data-live-text] .hz-w")).toHaveCount(words.length);
      await expect(ok(page)).toHaveCount(0);
      await expect(label(page)).toContainText("أسمعك");
      for (let i = 0; i < words.length; i += 5) {
        await say(page, words.slice(i, i + 5));
        await page.waitForTimeout(300);
      }
      await expect(page.locator("[data-result-score]")).toContainText(["٤ من ٤", "٥ من ٥", "٦ من ٦"][n]!, {
        timeout: 15_000,
      });
    }
    // The last surah of all: nothing more to go on to.
    await expect(page.locator("[data-live-mic]")).toHaveAttribute("aria-pressed", "false");
    expect(await lab(page)).toEqual({ rounds: 1, open: 1, max: 1 });
    expect(sent).toBe(0);
    // Another sound takes the microphone's place at once.
    await press(page, '[data-tab="learn"]');
    await press(page, "[data-play]");
    await expect.poll(async () => (await lab(page)).open).toBe(0);
  });

  test("a reciter searched for by voice takes nothing from the recitation's one round", async ({ page }) => {
    await page.route("**/audio-timing/reads.json", (r) =>
      r.fulfill({ json: { recitations: [900002, 900007, 123] } }),
    );
    await install(page, "iphone");
    await open(page);
    await page.click("[data-live-mic]");
    await say(page, IKHLAS.slice(0, 4));
    await expect(ok(page)).toHaveCount(4);
    const field = page.locator("select[data-reciter] + details");
    await press(page, "select[data-reciter] + details > summary");
    await expect(field).toHaveAttribute("open", "");
    await press(page, "select[data-reciter] + details .sl-mic");
    // The recitation waits meanwhile.
    await expect(label(page)).toHaveText("متوقف مؤقتًا");
    await expect(field.locator(".sl-mic")).toHaveClass(/is-listening/);
    await say(page, ["الباسط"]);
    await expect(field.locator("[role=option]:not([hidden])")).toHaveCount(1);
    await expect(field.locator(".sl-mic")).toHaveAttribute("aria-pressed", "false");
    await press(page, "select[data-reciter] + details [role=option]:not([hidden])");
    await press(page, "[data-live-pause]");
    await say(page, IKHLAS.slice(4, 8));
    await expect(ok(page)).toHaveCount(8);
    expect(await lab(page)).toEqual({ rounds: 1, open: 1, max: 1 });
  });

  test("a search by voice before the recitation leaves it the round that hears", async ({ page }) => {
    await page.route("**/audio-timing/reads.json", (r) =>
      r.fulfill({ json: { recitations: [900002, 900007, 123] } }),
    );
    await page.route("**/recite?lang=ar", (r) => r.fulfill({ json: { text: "عبد الباسط", words: [] } }));
    await install(page, "iphone");
    await open(page);
    const field = page.locator("select[data-reciter] + details");
    await press(page, "select[data-reciter] + details > summary");
    await press(page, "select[data-reciter] + details .sl-mic");
    await expect(field.locator(".sl-mic")).toHaveClass(/is-listening/);
    await page.waitForTimeout(1200);
    await press(page, "select[data-reciter] + details .sl-mic");
    await expect(field.locator("[role=option]:not([hidden])")).toHaveCount(1);
    await press(page, "select[data-reciter] + details [role=option]:not([hidden])");
    expect((await lab(page)).rounds).toBe(0);
    await page.click("[data-live-mic]");
    await say(page, IKHLAS.slice(0, 4));
    await expect(ok(page)).toHaveCount(4);
    expect(await lab(page)).toEqual({ rounds: 1, open: 1, max: 1 });
  });

  test("the AI only when the reader chooses it, and then it stays chosen", async ({ page }) => {
    await install(page, "iphone");
    await answer(page, [...IKHLAS]);
    await open(page, "ai");
    await page.uncheck("[data-auto-next]");
    await page.click("[data-live-mic]");
    await expect(page.locator("[data-result-score]")).toContainText("الصحيح ٤ من ٤", { timeout: 40_000 });
    expect((await lab(page)).rounds).toBe(0);
    await page.reload();
    await press(page, '[data-tab="test"]');
    await expect(page.locator("[data-group=engine] [data-v=ai]")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-auto-next]")).not.toBeChecked();
  });
});

test("the same passage waits, as it was left, behind every tab, button and way of reciting", async ({
  page,
}) => {
  await install(page, "chrome", 60_000);
  await open(page, "browser");
  const mic = page.locator("[data-live-mic]");
  const start = page.locator("[data-start-test]");
  await mic.click();
  await say(page, IKHLAS.slice(0, 6));
  await expect(ok(page)).toHaveCount(6);
  // Another tab and back: paused, nothing lost, and the start button leads back to it.
  await press(page, '[data-tab="learn"]');
  await expect.poll(async () => (await lab(page)).open).toBe(0);
  await press(page, '[data-tab="test"]');
  await expect(label(page)).toHaveText("متوقف مؤقتًا");
  await expect(start).toHaveText("ارجع إلى التسميع");
  await expect(ok(page)).toHaveCount(6);
  // Another way of reciting and back.
  await press(page, "[data-group=tmode] [data-v=reveal]");
  await expect(page.locator("[data-reveal]")).toBeVisible();
  await expect(page.locator("[data-live]")).toBeHidden();
  await press(page, "[data-group=tmode] [data-v=live]");
  await expect(page.locator("[data-reveal]")).toBeHidden();
  await expect(ok(page)).toHaveCount(6);
  // The start button goes on with it; a fast double press on the microphone changes nothing.
  await start.click();
  await expect(label(page)).toContainText("أسمعك");
  await press(page, "[data-live-mic]");
  await press(page, "[data-live-mic]");
  await expect(label(page)).toContainText("أسمعك");
  await say(page, IKHLAS.slice(6, 8));
  await expect(ok(page)).toHaveCount(8);
  // Pause and go on with the other button.
  await press(page, "[data-live-pause]");
  await expect(mic).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("[data-live-pause-label]")).toHaveText("متابعة");
  // The page opened again: the recitation is still there.
  await page.reload();
  await expect(page.locator("[data-live]")).toBeVisible();
  await expect(ok(page)).toHaveCount(8);
  await expect(page.locator("[data-live-status]")).toContainText("من حيث توقفت");
  await press(page, "[data-live-pause]");
  await say(page, IKHLAS.slice(8));
  await expect(page.locator("[data-result-score]")).toContainText("الصحيح ٤ من ٤", { timeout: 15_000 });
  // The next surah is listening by now; once more this one, from its start.
  await expect(page.locator("[data-surah]")).toHaveValue("113");
  await expect(label(page)).toContainText("أسمعك");
  await page.click("[data-again]");
  await expect(page.locator("[data-surah]")).toHaveValue("112");
  await expect(page.locator("[data-live-text] .hz-w")).toHaveCount(15);
  await expect(page.locator("[data-result]")).toBeHidden();
  await expect(ok(page)).toHaveCount(0);
  await expect(start).toHaveText("ارجع إلى التسميع");
  // Another passage: what was recited of this one is kept in the history.
  await press(page, "[data-live-mic]");
  await say(page, IKHLAS.slice(0, 6));
  await expect(ok(page)).toHaveCount(6);
  await choose(page, "[data-surah]", "114");
  await expect(start).toHaveText("ابدأ التسميع");
  await start.click();
  await expect(page.locator("[data-live-text] .hz-w")).toHaveCount(20);
  await expect(page.locator(".site-toast").last()).toContainText("سجل الجلسات");
  await expect.poll(async () => (await lab(page)).open).toBe(0);
});

test("the day's free allowance used up: it says so and keeps the recitation", async ({ page }) => {
  let calls = 0;
  await page.route("**/recite", (route) =>
    ++calls === 1
      ? route.fulfill({
          json: {
            text: "قل هو الله أحد",
            speech: 2,
            words: IKHLAS.slice(0, 4).map((w, i) => [w, i, i + 0.5]),
          },
        })
      : route.fulfill({ status: 503, json: { error: "quota" } }),
  );
  await page.goto("/ar/hifz");
  // No speech recognition in the browser to go on with.
  await page.evaluate(() => {
    const w = window as unknown as Record<string, unknown>;
    w.SpeechRecognition = w.webkitSpeechRecognition = undefined;
  });
  await choose(page, "[data-surah]", "112");
  await page.click('[data-tab="test"]');
  await press(page, "[data-group=engine] [data-v=ai]");
  await page.click("[data-start-test]");
  await page.click("[data-live-mic]");
  await expect(ok(page)).toHaveCount(4, { timeout: 20_000 });
  await expect(page.locator("[data-live-status]")).toContainText("حد اليوم", { timeout: 30_000 });
  await expect(page.locator("[data-live-mic]")).toHaveAttribute("aria-pressed", "false");
  await expect(ok(page)).toHaveCount(4);
  await press(page, "[data-group=tmode] [data-v=reveal]");
  await expect(page.locator("[data-reveal-text] .hz-w")).toHaveCount(15);
});

const BUTTONS = [
  ...["learn", "test", "review", "progress"].map((t) => `[data-tab="${t}"]`),
  ...["live", "reveal", "voice", "type", "quiz"].map((m) => `[data-group=tmode] [data-v=${m}]`),
  "[data-group=engine] [data-v=ai]",
  "[data-group=engine] [data-v=browser]",
  "[data-group=hpat] [data-v=random]",
  "[data-group=hpat] [data-v=all]",
  "[data-play]",
  "[data-next]",
  "[data-test-now]",
  "[data-start-test]",
  "[data-random-test]",
  "[data-live-mic]",
  "[data-live-mic]",
  "[data-live-pause]",
  "[data-live-peek]",
  "[data-live-finish]",
  "[data-live-restart]",
  "[data-mic]",
  "[data-mic]",
  "[data-listen]",
  "[data-voice-retry]",
  '[data-grade="1"]',
  "[data-reveal-all]",
  '[data-q="2"]',
  "[data-reveal-finish]",
  "[data-quiz-options] button",
  "[data-quiz-next]",
  "[data-quiz-finish]",
  "[data-identify]",
  "[data-again]",
  "[data-next-passage]",
];

for (const seed of [1, 2, 3])
  test(`any order of presses leaves the page working (${seed})`, async ({ page }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await install(page, "chrome");
    await page.route("**/recite", (route) => route.fulfill({ json: { text: "", speech: 0, words: [] } }));
    await page.goto("/ar/hifz");
    await choose(page, "[data-surah]", "112");
    let n = seed * 7919;
    const random = () => (n = (n * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32;
    const log: string[] = [];
    for (let i = 0; i < 60; i++) {
      const pick = random();
      const twice = random() < 0.25;
      const pressed = await page.evaluate(
        ([buttons, pick, twice]) => {
          const shown = buttons.filter((b) => {
            const e = document.querySelector<HTMLButtonElement>(b);
            return e && !e.closest("[hidden]") && !e.disabled;
          });
          const b = shown[Math.floor(pick * shown.length)]!;
          document.querySelector<HTMLElement>(b)!.click();
          if (twice) document.querySelector<HTMLElement>(b)?.click();
          (window as unknown as { lab: Lab }).lab.say("قل هو الله أحد");
          return b + (twice ? " x2" : "");
        },
        [BUTTONS, pick, twice] as const,
      );
      log.push(pressed);
      await page.waitForTimeout([0, 30, 150, 500][Math.floor(random() * 4)]!);
    }
    const why = log.join(" > ");
    expect(errors, why).toEqual([]);
    expect((await lab(page)).max, why).toBeLessThanOrEqual(1);
    // From wherever that led: another passage, recited to its end.
    await press(page, '[data-tab="learn"]');
    await choose(page, "[data-surah]", "108");
    await press(page, '[data-tab="test"]');
    await press(page, "[data-group=tmode] [data-v=live]");
    await press(page, "[data-group=engine] [data-v=browser]");
    await press(page, "[data-start-test]");
    await expect(page.locator("[data-live-text] .hz-w"), why).toHaveCount(10);
    await expect(ok(page), why).toHaveCount(0);
    await press(page, "[data-live-mic]");
    await say(page, "إنا أعطيناك الكوثر فصل لربك وانحر إن شانئك هو الأبتر".split(" "));
    await expect(page.locator("[data-result-score]"), why).toContainText("الصحيح ٣ من ٣", {
      timeout: 15_000,
    });
    // It goes on to the next surah by itself; leaving it closes the microphone.
    await expect(page.locator("[data-surah]"), why).toHaveValue("109");
    await expect(label(page), why).toContainText("أسمعك");
    await press(page, '[data-tab="learn"]');
    await expect.poll(async () => (await lab(page)).open).toBe(0);
  });
