import { expect, test } from "@playwright/test";

test("search and back", async ({ page }) => {
  const log: string[] = [];
  page.on("console", (m) => log.push("console " + m.text().slice(0, 200)));
  page.on("pageerror", (e) => log.push("ERR " + String(e).slice(0, 300)));
  page.on("request", (r) => { if (/v1\/search|ar\/search|112/.test(r.url())) log.push("req " + r.method() + " " + r.url().slice(0, 140)); });
  page.on("requestfailed", (r) => log.push("FAILED " + r.url().slice(0, 140) + " " + r.failure()?.errorText));
  page.on("response", (r) => { if (/v1\/search/.test(r.url())) log.push("res " + r.status() + " " + r.url().slice(0, 140)); });
  await page.goto("/ar/search");
  const st = async (n: string) => log.push(n + " " + (await page.evaluate(() => JSON.stringify({ u: location.href, s: history.state, nav: !!(window as any).navigation, swr: !!navigator.serviceWorker?.controller, vt: "startViewTransition" in document, len: history.length, html: document.querySelector("astro-island")?.outerHTML.slice(0, 300), txt: document.querySelector("main")?.textContent?.replace(/\s+/g, " ").slice(0, 500) }))));
  await page.evaluate(() => { for (const n of ["astro:before-preparation", "astro:after-swap", "astro:page-load"]) document.addEventListener(n, () => console.log(n, location.href)); addEventListener("popstate", (e) => console.log("popstate", JSON.stringify(e.state), location.href)); });
  await page.fill("#sq", "قل هو الله احد");
  await page.locator(".search-form button[type=submit]").click();
  await expect(page.locator(".results li").first()).toContainText("١١٢:١");
  await st("found");
  await page.locator(".results li").first().locator("a").click();
  await expect(page).toHaveURL(/\/ar\/quran\/112\/1$/);
  await page.waitForTimeout(600);
  await st("ayah");
  await page.goBack().catch((e) => log.push("goBack: " + String(e).slice(0, 200)));
  await page.waitForTimeout(2500);
  await st("back");
  console.log("DBG\n" + log.join("\n"));
});

const PATHS = ["/ar", "/en/quran/2", "/ar/quran/2", "/ar/quran/36", "/fr/quran/2", "/ur/quran/2", "/ar/quran/page/3", "/ar/quran/juz/1", "/ar/quran/2/255", "/ar/hifz", "/ar/books", "/ar/encyclopedia", "/ar/topics/creation", "/ar/hadith/bukhari", "/ar/adhkar/sabah", "/ar/prayer", "/ar/qibla", "/ar/media", "/ar/tajweed/check", "/ar/khatma", "/ar/bookmarks", "/ar/library", "/ar/radio", "/ar/reciters/123", "/ar/stories", "/ar/asmaa", "/ar/hijri", "/ar/games/which-surah", "/fr/quran/fahras", "/th/quran/112"];
for (const p of PATHS)
  test("wide " + p, async ({ page }) => {
    const errs: string[] = [];
    page.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
    await page.goto(p);
    const look = () => page.evaluate(() => {
      const W = document.documentElement.clientWidth, over = document.documentElement.scrollWidth - W, off: string[] = [];
      if (over > 1) for (const e of document.querySelectorAll("body *")) { const b = e.getBoundingClientRect(); if (b.width && (b.right > W + 1 || b.left < -1)) { off.push(`${e.tagName}.${String((e as any).className?.baseVal ?? e.className).slice(0, 60)} ${Math.round(b.left)}..${Math.round(b.right)} y${Math.round(b.top)} pos:${getComputedStyle(e).position} «${(e.textContent ?? "").trim().slice(0, 40)}» in ${e.parentElement?.className}`); if (off.length > 8) break; } }
      return { W, over, off };
    });
    const a = await look(); await page.waitForTimeout(1500); const b = await look();
    if (a.over > 1 || b.over > 1 || errs.length) console.log("WIDE " + p + " " + JSON.stringify({ a, b, errs }));
  });
