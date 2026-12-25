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
