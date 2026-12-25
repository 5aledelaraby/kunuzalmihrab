import { test } from "@playwright/test";
test("measure", async ({ page }, info) => {
  await page.addInitScript(() => localStorage.setItem("kunuz:v1:tour", JSON.stringify({ off: true })));
  const say = async (n: string) => console.log("M", info.project.name, n, await page.evaluate(() => {
    const r = (k: string) => { const e = document.querySelector(`[data-verse="${k}"]`)!; const b = e.getBoundingClientRect(); return `${k.slice(3)}:${Math.round(b.top)}-${Math.round(b.bottom)}`; };
    return [innerHeight, "band", Math.round(innerHeight * 0.2), Math.round(innerHeight * 0.4), r("18:22"), r("18:23"), r("18:24"), r("18:25"), "saved", JSON.parse(localStorage.getItem("kunuz:v1:last-read") ?? "null")?.key].join(" ");
  }));
  await page.goto("/ar/quran/18", { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await say("open");
  const put = () => page.locator('[data-verse="18:24"]').evaluate((el) => scrollTo({ top: el.getBoundingClientRect().top + scrollY - innerHeight * 0.21, behavior: "instant" }));
  await put(); await page.waitForTimeout(100); await say("put1"); await page.waitForTimeout(1500); await say("put1+1.5s");
  await put(); await page.waitForTimeout(1500); await say("put2");
  for (let i = 0; i < 4; i++) {
    await page.goto("/ar"); await page.waitForTimeout(800);
    const t = await page.locator("[data-hero-read]").textContent();
    await page.locator("[data-hero-read]").click();
    await page.waitForURL(/quran\/18#/); await page.waitForTimeout(3500);
    await say(`round ${i + 1} from «${t?.trim().replace(/\s+/g, " ")}» ${page.url().split("#")[1]}`);
  }
});
