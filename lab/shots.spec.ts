import AxeBuilder from "@axe-core/playwright";
import { test, type Page } from "@playwright/test";
const OUT = process.env.OUT!;
const quiet = (page: Page, theme?: string) =>
  page.addInitScript((t) => {
    localStorage.setItem("kunuz:v2:install", JSON.stringify({ closed: Date.now() }));
    if (t) localStorage.setItem("kunuz:v1:theme2", JSON.stringify(t));
  }, theme);
async function look(page: Page, id: string) {
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${id}.jpg`, type: "jpeg", quality: 70, scale: "css" });
  const facts = await page.evaluate(() => {
    const q = (s: string) => document.querySelector<HTMLElement>(s);
    const r = (s: string) => { const b = q(s)?.getBoundingClientRect(); return b && [b.x, b.y, b.width, b.height].map(Math.round); };
    return { inner: [innerWidth, innerHeight], over: document.documentElement.scrollWidth - document.documentElement.clientWidth, font: q(".rp-search") && getComputedStyle(q(".rp-search")!).fontSize, sheet: r(".rp-sheet"), search: r(".rp-search"), close: r(".rp-sheet > .sheet-close"), list: r(".rp-list"), rows: document.querySelectorAll(".rp-row:not([hidden])").length, now: q("[data-rp-now]")?.textContent, status: q("[data-rp-status]")?.textContent };
  });
  console.log(id, JSON.stringify(facts));
}
for (const [locale, typed, theme] of [["ar", "منشا"], ["ar", "عبدالباسط", "dark"], ["ar", "حصرى", "sepia"], ["en", "basit"], ["ur", "العفاسی"], ["vi", "sudais"], ["fa", "xqzt"]] as const)
  test(`${locale} ${theme ?? "auto"} desk`, async ({ page }, info) => {
    const id = `${info.project.name}-${locale}-${theme ?? "auto"}`;
    await quiet(page, theme);
    await page.goto(`/${locale}/quran/38`);
    const button = page.locator("[data-recitation-picker] > summary");
    await button.waitFor();
    await button.scrollIntoViewIfNeeded();
    await look(page, `${id}-1closed`);
    await button.click();
    await look(page, `${id}-2open`);
    const axe = await new AxeBuilder({ page }).include("[data-recitation-picker]").analyze();
    console.log(id, "axe", JSON.stringify(axe.violations.map((v) => [v.id, v.nodes.length, v.nodes[0]?.html.slice(0, 160), v.nodes[0]?.failureSummary?.slice(0, 200)])));
    await page.locator(".rp-search").fill(typed);
    await look(page, `${id}-3typed`);
    console.log(id, JSON.stringify((await page.locator(".rp-row:not([hidden])").allInnerTexts()).slice(0, 12)));
  });
test("no page wider than the phone", async ({ page }) => {
  await quiet(page);
  for (const l of ["ar", "en", "fr", "ru", "de", "id", "tr", "ur", "fa", "bn", "th", "zh", "es", "vi"]) {
    await page.goto(`/${l}/quran/112`);
    if (!(await page.locator("[data-recitation-picker] > summary").isVisible().catch(() => false))) await page.waitForTimeout(800);
    const w = await page.evaluate(() => {
      const now = document.querySelector("[data-rp-now]");
      const over = () => document.documentElement.scrollWidth - document.documentElement.clientWidth;
      const a = over();
      if (now) now.textContent = "محمد صديق المنشاوي Abdulbasit Abdulsamad - Rewayat Warsh A'n Nafi' Men Tariq Alazraq";
      return [a, over(), innerWidth, !!now];
    });
    console.log("width", l, JSON.stringify(w));
  }
});
test("with the keyboard open (stand-in)", async ({ page }) => {
  await quiet(page);
  await page.addInitScript(() => {
    const view = Object.assign(new EventTarget(), { height: innerHeight, width: innerWidth, offsetTop: 0, offsetLeft: 0, scale: 1 });
    Object.defineProperty(window, "visualViewport", { value: view, configurable: true });
  });
  await page.goto("/ar/quran/38");
  await page.locator("[data-recitation-picker] > summary").click();
  const set = (h: number, top: number) => page.evaluate(([h, top]) => { const v = visualViewport as any; v.height = h; v.offsetTop = top; v.dispatchEvent(new Event("resize")); }, [h, top]);
  await page.locator(".rp-search").click();
  await set(340, 60);
  await page.locator(".rp-search").fill("ياسر");
  await look(page, test.info().project.name + "-keyboard-1up");
  await page.locator(".rp-search").blur();
  await set(659, 0);
  await look(page, test.info().project.name + "-keyboard-2down");
});
