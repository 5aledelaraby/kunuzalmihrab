import AxeBuilder from "@axe-core/playwright";
import { test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
const OUT = process.env.OUT!;
const quiet = (page: Page, theme?: string) =>
  page.addInitScript((t) => {
    localStorage.setItem("kunuz:v2:install", JSON.stringify({ closed: Date.now() }));
    if (t) localStorage.setItem("kunuz:v1:theme2", JSON.stringify(t));
  }, theme);
async function look(page: Page, id: string, box?: string) {
  id = `${test.info().project.name}-${id}`;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${id}.jpg`, type: "jpeg", quality: 70, scale: "css" });
  const facts = await page.evaluate(() => {
    const r = (s: string) => { const b = [...document.querySelectorAll<HTMLElement>(s)].find((e) => e.getClientRects().length)?.getBoundingClientRect(); return b && [b.x, b.y, b.width, b.height].map(Math.round); };
    return { inner: [innerWidth, innerHeight], over: document.documentElement.scrollWidth - document.documentElement.clientWidth, sheet: r(".list-sheet, .player-sheet"), search: r(".sl-search"), list: r(".sl-list"), who: r(".player-who"), player: r(".player"), rows: [...document.querySelectorAll(".sl-row")].filter((e) => e.getClientRects().length).length, focus: document.activeElement?.className };
  });
  console.log(id, JSON.stringify(facts));
  if (box) {
    const axe = await new AxeBuilder({ page }).include(box).analyze();
    console.log(id, "axe", JSON.stringify(axe.violations.map((v) => [v.id, v.nodes.length, v.nodes[0]?.html.slice(0, 160), v.nodes[0]?.failureSummary?.slice(0, 200)])));
  }
}
async function play(page: Page, path: string) {
  const body = readFileSync("e2e/fixtures/silence.mp3");
  await page.route("**/*.mp3", (r) => r.fulfill({ body, contentType: "audio/mpeg" }));
  await page.goto(path);
  await page.locator("[data-play-surah]").click();
  await page.locator(".player").waitFor();
}
for (const [l, theme] of [["ar", ""], ["ar", "light"], ["ar", "dark"], ["en", ""]])
  test(`player ${l} ${theme}`, async ({ page }) => {
    await quiet(page, theme);
    await play(page, `/${l}/quran/38`);
    const n = `player-${l}${theme}`;
    await look(page, `${n}-1bar`, ".player");
    await page.locator(".player-who").click();
    await look(page, `${n}-2list`, ".player-sheet");
    await page.locator(".sl-search").first().fill(l === "ar" ? "منشا" : "basit");
    await look(page, `${n}-3typed`);
    await page.keyboard.press("Escape");
    await page.locator("[data-testid=player-options]").click();
    await page.locator(".sheet-link").click();
    await look(page, `${n}-4options`);
    await page.keyboard.press("Escape");
    await page.locator("[data-testid=player-expand]").click();
    await look(page, `${n}-5full`, ".np-who");
  });
for (const [l, p] of [["ar", "hifz"], ["ar", "media"], ["en", "hifz"], ["vi", "hifz"], ["en", "media"]])
  test(`form ${l} ${p}`, async ({ page }) => {
    await quiet(page);
    await page.route("**/audio-timing/reads.json", (r) => r.fulfill({ json: { recitations: [900001,900002,900003,900004,900005,900006,900007,900008,900009,900010,900011,900012,123,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15] } }));
    await page.goto(`/${l}/${p}`);
    const f = page.locator("select[data-reciter] + details");
    await f.waitFor({ state: "attached" });
    await f.scrollIntoViewIfNeeded();
    await look(page, `${p}-${l}-1closed`, "select[data-reciter] + details");
    await f.locator("summary").click();
    await look(page, `${p}-${l}-2open`, "select[data-reciter] + details");
    await f.locator(".sl-search").fill("عبدالباسط");
    await look(page, `${p}-${l}-3typed`);
  });
test("surah page", async ({ page }) => {
  await quiet(page);
  await page.goto("/ar/quran/38");
  await page.locator("[data-recitation-picker] > summary").click();
  await look(page, "surah-2open", "[data-recitation-picker]");
});
test("player sheet with the keyboard open (stand-in)", async ({ page }) => {
  await quiet(page);
  await page.addInitScript(() => {
    const view = Object.assign(new EventTarget(), { height: innerHeight, width: innerWidth, offsetTop: 0, offsetLeft: 0, scale: 1 });
    Object.defineProperty(window, "visualViewport", { value: view, configurable: true });
  });
  await play(page, "/ar/quran/38");
  await page.locator(".player-who").click();
  await page.locator(".sl-search").first().click();
  await page.evaluate(() => { const v = visualViewport as any; v.height = 340; v.offsetTop = 60; v.dispatchEvent(new Event("resize")); });
  await page.locator(".sl-search").first().fill("ياسر");
  await look(page, "keyboard");
});

const EAR = () => {
  const w = window as any;
  w.SpeechRecognition = w.webkitSpeechRecognition = class {
    start() { w.live = this; setTimeout(() => { if (w.refuse) { (this as any).onerror?.({ error: "not-allowed" }); (this as any).onend?.(); } else (this as any).onstart?.(); }, 50); }
    stop() { setTimeout(() => (this as any).onend?.(), 30); }
    abort() { this.stop(); }
  };
  w.sayIt = (t: string, f = true) => w.live.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: t }], { isFinal: f })] });
};
for (const [l, theme] of [["ar", ""], ["ar", "dark"], ["en", ""], ["ur", ""], ["vi", ""]])
  test(`voice ${l} ${theme}`, async ({ page }) => {
    await quiet(page, theme);
    await page.addInitScript(EAR);
    await play(page, `/${l}/quran/38`);
    const n = `voice-${l}${theme}`;
    await page.locator(".player-who").click();
    await look(page, `${n}-1list`, ".player-sheet");
    await page.locator(".player-sheet .sl-mic").click();
    await page.waitForTimeout(300);
    await look(page, `${n}-2listening`, ".player-sheet");
    await page.evaluate((t) => (window as any).sayIt(t), l === "ar" ? "الشيخ الحصاري" : "Sheikh Husari");
    await look(page, `${n}-3found`, ".player-sheet");
    await page.evaluate(() => ((window as any).refuse = true));
    await page.locator(".player-sheet .sl-mic").click();
    await page.waitForTimeout(300);
    await look(page, `${n}-4refused`, ".player-sheet");
    await page.keyboard.press("Escape");
    await page.evaluate(() => ((window as any).refuse = false));
    await page.locator("[data-recitation-picker] > summary").click();
    await look(page, `${n}-5surah`, "[data-recitation-picker]");
  });
for (const p of ["hifz", "media"])
  test(`voice form ${p}`, async ({ page }) => {
    await quiet(page);
    await page.addInitScript(EAR);
    await page.goto(`/ar/${p}`);
    const f = page.locator("select[data-pick-list] + details:visible, select[data-reciter] + details:visible").first();
    await f.waitFor();
    await f.scrollIntoViewIfNeeded();
    await f.locator("summary").click();
    await look(page, `voice-${p}-1open`, "details[open].list-pick");
    await f.locator(".sl-mic").click();
    await page.waitForTimeout(300);
    await look(page, `voice-${p}-2listening`, "details[open].list-pick");
  });

for (const file of ["silence.mp3", "tone-30s.mp3"])
  test(`debug ${file}`, async ({ page }) => {
    await quiet(page);
    await page.addInitScript(EAR);
    await page.addInitScript(() => {
      const t0 = performance.now();
      const say = (...x: unknown[]) => console.log("DBG", Math.round(performance.now() - t0), ...x);
      for (const n of ["kunuz:control", "kunuz:recitation", "kunuz:voice"]) window.addEventListener(n, (e) => say(n, JSON.stringify((e as CustomEvent).detail)));
      window.addEventListener("popstate", () => say("popstate"));
      document.addEventListener("click", (e) => say("click", (e.target as Element).textContent?.slice(0, 40)), true);
      setInterval(() => { const p = document.querySelector<HTMLElement>(".player"); if (!p) return; const now = [p.dataset.status, p.querySelector("[data-testid=player-title]")?.textContent, p.querySelector("[data-testid=player-reciter]")?.textContent, document.querySelector(".toast,[role=status].player-toast")?.textContent].join("|"); if (now !== (window as any).was) { (window as any).was = now; say(now); } }, 30);
    });
    page.on("console", (m) => m.text().startsWith("DBG") && console.log(test.info().project.name, m.text()));
    page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
    page.on("request", (r) => r.url().includes("audio-timing") && console.log("REQ", r.url()));
    page.on("requestfailed", (r) => console.log("FAILED", r.url(), r.failure()?.errorText));
    const body = readFileSync("e2e/fixtures/" + file);
    await page.route("**/*.mp3", (r) => r.fulfill({ body, contentType: "audio/mpeg" }));
    await page.goto("/ar/quran/1");
    await page.locator("[data-play-surah]").click();
    await page.locator(".player[data-status=playing]").waitFor();
    await page.getByTestId("player-reciter").click();
    const sheet = page.getByRole("dialog", { name: "اختر القارئ" });
    await sheet.locator(".sl-mic").click();
    await page.waitForTimeout(200);
    await page.evaluate(() => (window as any).sayIt("الحصري", false));
    await sheet.locator("[role=option]:visible").first().click();
    await page.waitForTimeout(4000);
    console.log(test.info().project.name, file, await page.getByTestId("player-reciter").textContent());
  });
