/** The microphone in the search box of a list: a stand-in takes the place of the browser's recognition. */
import { expect, test, type Page } from "@playwright/test";
import { stubAudio } from "./helpers";

interface Ear {
  lang: string;
  open: number;
  /** Says the phrase, with other guesses after it; false while nothing listens. */
  say(guesses: string[], final?: boolean): boolean;
}
const ear = (page: Page) => page.evaluate(() => ({ ...(window as unknown as { ear: Ear }).ear }));
const say = (page: Page, guesses: string[], final = true) =>
  expect
    .poll(() =>
      page.evaluate(([g, f]) => (window as unknown as { ear: Ear }).ear.say(g, f), [guesses, final] as const),
    )
    .toBe(true);

/** `answer`: what the visitor says to the question about the microphone. */
async function install(page: Page, answer: "allow" | "refuse" | "none") {
  await stubAudio(page);
  await page.addInitScript((answer) => {
    const w = window as unknown as Record<string, unknown>;
    if (answer === "none") {
      delete w.webkitSpeechRecognition;
      delete w.SpeechRecognition;
      return;
    }
    let live: Rec | null = null;
    const hearing = (r: Rec) => (live = r);
    const ear: Ear = { lang: "", open: 0, say: () => false };
    class Rec {
      lang = "";
      onstart?: () => void;
      onresult?: (e: unknown) => void;
      onerror?: (e: { error: string }) => void;
      onend?: () => void;
      start() {
        ear.open++;
        ear.lang = this.lang;
        setTimeout(() => {
          if (answer === "refuse") {
            this.onerror?.({ error: "not-allowed" });
            this.end();
            return;
          }
          hearing(this);
          this.onstart?.();
        }, 50);
      }
      stop() {
        setTimeout(() => this.end(), 30);
      }
      abort() {
        this.stop();
      }
      private over = false;
      end() {
        if (this.over) return;
        this.over = true;
        ear.open--;
        if (live === this) live = null;
        this.onend?.();
      }
    }
    ear.say = (guesses, final = true) => {
      if (!live) return false;
      const result = Object.assign(
        guesses.map((transcript) => ({ transcript })),
        { isFinal: final },
      );
      live.onresult?.({ resultIndex: 0, results: [result] });
      return true;
    };
    w.ear = ear;
    w.SpeechRecognition = w.webkitSpeechRecognition = Rec;
  }, answer);
}

const status = (page: Page) => page.locator(".player");
async function playing(page: Page, path = "/ar/quran/1") {
  await page.goto(path);
  await page.locator("[data-play-surah]").click();
  await expect(status(page)).toHaveAttribute("data-status", "playing");
}

test("a reciter is found by saying the name, and the surah waits meanwhile", async ({ page }) => {
  await install(page, "allow");
  await playing(page);
  await page.getByTestId("player-reciter").click();
  const sheet = page.getByRole("dialog", { name: "اختر القارئ" });
  const mic = sheet.getByRole("button", { name: "ابحث بصوتك" });
  const box = sheet.getByRole("searchbox");
  await mic.click();
  await expect(mic).toHaveAttribute("aria-pressed", "true");
  await expect(status(page)).toHaveAttribute("data-status", "paused");
  await expect(box).toHaveAttribute("placeholder", "تكلّم الآن…");
  expect((await ear(page)).lang).toBe("ar-SA");
  await say(page, ["الشيخ"], false);
  await expect(box).toHaveValue("الشيخ");
  // Heard a little differently, and with a word that is no part of the name.
  await say(page, ["الشيخ المنشاوه", "المنشاوى المجود"]);
  await expect(box).toHaveValue("المنشاوى المجود");
  await expect(mic).toHaveAttribute("aria-pressed", "false");
  await expect(status(page)).toHaveAttribute("data-status", "playing");
  expect((await ear(page)).open).toBe(0);
  const first = sheet.locator("[role=option]:visible").first();
  await expect(first).toContainText("المنشاوي");
  await first.click();
  await expect(page.getByTestId("player-reciter")).toContainText("المنشاوي");
  await expect(status(page)).toHaveAttribute("data-status", "playing");
});

test("a row pressed while it still listens is chosen, and the surah goes on with it", async ({ page }) => {
  await install(page, "allow");
  await playing(page);
  await page.getByTestId("player-reciter").click();
  const sheet = page.getByRole("dialog", { name: "اختر القارئ" });
  await sheet.locator(".sl-mic").click();
  await say(page, ["الحصري"], false);
  // The first ones come through Quran.com, whose sound a test without https cannot ask for.
  const last = sheet.locator("[role=option]:visible").last();
  await expect(last).toContainText("الحصري");
  await last.click();
  await expect(sheet).toBeHidden();
  await expect(page.getByTestId("player-reciter")).toContainText("الحصري");
  await expect(status(page)).toHaveAttribute("data-status", "playing");
  expect((await ear(page)).open).toBe(0);
});

test("a refused microphone is said in the list, and typing goes on", async ({ page }) => {
  await install(page, "refuse");
  await playing(page);
  await page.getByTestId("player-reciter").click();
  const sheet = page.getByRole("dialog", { name: "اختر القارئ" });
  await sheet.locator(".sl-mic").click();
  await expect(sheet.locator(".sl-status")).toContainText("اسمح للموقع باستخدام الميكروفون");
  await expect(sheet.locator(".sl-status")).toBeVisible();
  await expect(status(page)).toHaveAttribute("data-status", "playing");
  await sheet.getByRole("searchbox").fill("العفاسي");
  await expect(sheet.locator("[role=option]:visible").first()).toContainText("العفاسي");
  await expect(sheet.locator(".sl-status")).not.toContainText("اسمح");
});

test("in the page's language; closing the list ends it", async ({ page }) => {
  await install(page, "allow");
  await page.goto("/en/quran/1");
  await page.locator("[data-recitation-picker] > summary").click();
  const sheet = page.locator("[data-recitation-picker] [role=dialog]");
  await sheet.getByRole("button", { name: "Search by voice" }).click();
  await say(page, ["Sheikh Sudes"]);
  expect((await ear(page)).lang).toBe("en-US");
  await expect(sheet.locator("[role=option]:visible").first()).toContainText("Sudais");
  await sheet.locator(".sl-mic").click();
  await expect.poll(async () => (await ear(page)).open).toBe(1);
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect.poll(async () => (await ear(page)).open).toBe(0);
});

test("no button where the browser cannot hear", async ({ page }) => {
  await install(page, "none");
  await page.goto("/ar/quran/1");
  await page.locator("[data-recitation-picker] > summary").click();
  const sheet = page.locator("[data-recitation-picker] [role=dialog]");
  await expect(sheet.getByRole("searchbox")).toBeVisible();
  await expect(sheet.locator(".sl-mic")).toBeHidden();
});

test.describe("on iPhone, where the browser's own recognition hears once", () => {
  test.use({
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1",
  });

  /** A microphone in which a short phrase is said each time it is opened. */
  async function microphone(page: Page) {
    await install(page, "allow");
    await page.addInitScript(() => {
      const w = window as unknown as { mics: MediaStreamTrack[] };
      w.mics = [];
      // On the prototype: Safari's engine makes navigator.mediaDevices anew.
      MediaDevices.prototype.getUserMedia = async () => {
        const ctx = new AudioContext();
        const voice = ctx.createOscillator();
        const volume = ctx.createGain();
        const out = ctx.createMediaStreamDestination();
        volume.gain.value = 0.002;
        volume.gain.setValueAtTime(0.3, ctx.currentTime + 0.5);
        volume.gain.setValueAtTime(0.002, ctx.currentTime + 1.5);
        voice.connect(volume).connect(out);
        voice.start();
        w.mics.push(...out.stream.getTracks());
        return out.stream;
      };
    });
  }
  const open = (page: Page) =>
    page.evaluate(
      () =>
        (window as unknown as { mics: MediaStreamTrack[] }).mics.filter((t) => t.readyState === "live")
          .length,
    );

  test("three searches in a row are heard, each a short recording", ({ page }) => threeInARow(page));

  test.describe("in Chrome with the desktop site, which says it is a Mac", () => {
    test.use({
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143 Version/11.1.1 Safari/605.1.15",
    });
    test("three searches in a row are heard too", async ({ page }) => {
      await page.addInitScript(() =>
        Object.defineProperty(Navigator.prototype, "maxTouchPoints", { get: () => 5 }),
      );
      await threeInARow(page);
    });
  });

  async function threeInARow(page: Page) {
    await microphone(page);
    const sizes: number[] = [];
    const answers = ["الحصري.", "المنشاوي", "العفاسي"];
    await page.route("**/recite?lang=ar", (r) => {
      // Safari's engine does not show the test what was sent.
      sizes.push(r.request().postDataBuffer()?.length ?? 0);
      return r.fulfill({ json: { text: answers[sizes.length - 1], speech: 1, words: [] } });
    });
    await playing(page);
    await page.getByTestId("player-reciter").click();
    const sheet = page.getByRole("dialog", { name: "اختر القارئ" });
    const mic = sheet.locator(".sl-mic");
    for (const name of ["الحصري", "المنشاوي", "العفاسي"]) {
      await mic.click();
      await expect(mic).toHaveClass(/is-listening/);
      await expect(status(page)).toHaveAttribute("data-status", "paused");
      await expect(sheet.getByRole("searchbox")).toHaveValue(name);
      await expect(mic).toHaveAttribute("aria-pressed", "false");
      await expect(sheet.locator("[role=option]:visible").first()).toContainText(name);
      await expect(status(page)).toHaveAttribute("data-status", "playing");
      expect(await open(page)).toBe(0);
    }
    // At most three seconds each (32 KB a second), and never the browser's own recognition.
    for (const size of sizes) expect(size).toBeLessThan(96_044);
    expect((await ear(page)).lang).toBe("");
  }

  test("the day's allowance used up: it says so, and typing goes on", async ({ page }) => {
    await microphone(page);
    await page.route("**/recite?lang=ar", (r) => r.fulfill({ status: 503, json: { error: "quota" } }));
    await playing(page);
    await page.getByTestId("player-reciter").click();
    const sheet = page.getByRole("dialog", { name: "اختر القارئ" });
    await sheet.locator(".sl-mic").click();
    await expect(sheet.locator(".sl-status")).toContainText("البحث بالصوت غير متاح هنا الآن");
    await sheet.getByRole("searchbox").fill("العفاسي");
    await expect(sheet.locator("[role=option]:visible").first()).toContainText("العفاسي");
  });

  test("closing the list while it listens sends nothing", async ({ page }) => {
    await microphone(page);
    let sent = 0;
    await page.route("**/recite?lang=ar", (r) => {
      sent++;
      return r.fulfill({ json: { text: "", words: [] } });
    });
    await page.goto("/ar/quran/1");
    await page.locator("[data-recitation-picker] > summary").click();
    const sheet = page.locator("[data-recitation-picker] [role=dialog]");
    await sheet.locator(".sl-mic").click();
    await expect(sheet.locator(".sl-mic")).toHaveClass(/is-listening/);
    await page.keyboard.press("Escape");
    await expect.poll(() => open(page)).toBe(0);
    await page.waitForTimeout(1500);
    expect(sent).toBe(0);
  });
});
