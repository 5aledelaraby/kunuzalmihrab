import { test } from "@playwright/test";
for (let i = 0; i < 16; i++)
  test(`focus ${i}`, async ({ page }) => {
    await page.addInitScript(() => {
      const log: string[] = ((window as unknown as { __f: string[] }).__f = []);
      const d = (e: EventTarget | null) => {
        const x = e as HTMLElement | null;
        return x && x.tagName ? `${x.tagName}.${x.className}#${x.getAttribute?.("aria-label") ?? ""}` : String(x);
      };
      const put = (s: string) => log.push(`${Math.round(performance.now())} ${s}`);
      document.addEventListener("focusin", (e) => put("in " + d(e.target)), true);
      document.addEventListener("focusout", (e) => put("out " + d(e.target)), true);
      document.addEventListener("toggle", (e) => put("toggle " + (e.target as HTMLDetailsElement).open + " " + d(e.target) + " active=" + d(document.activeElement)), true);
      window.addEventListener("popstate", () => put("popstate active=" + d(document.activeElement)), true);
      window.addEventListener("keydown", (e) => { if (e.key !== "Tab") put("key " + e.key); }, true);
      document.addEventListener("astro:page-load", () => put("page-load"));
      document.addEventListener("astro:after-swap", () => put("after-swap"));
    });
    await page.goto("/ar/install");
    const gear = page.locator("header [data-open-site-settings]");
    const sheet = page.locator("[data-site-settings] [role=dialog]");
    await gear.focus();
    await page.keyboard.press("Enter");
    await sheet.waitFor({ state: "visible" });
    for (let k = 0; k < 40; k++) await page.keyboard.press("Tab");
    await page.keyboard.press("Escape");
    await sheet.waitFor({ state: "hidden" });
    await page.waitForTimeout(400);
    const r = await page.evaluate(() => ({
      a: document.activeElement?.outerHTML.slice(0, 160),
      h: document.hasFocus(),
      f: (window as unknown as { __f: string[] }).__f,
    }));
    const ok = r.a?.includes("data-open-site-settings");
    console.log(`FOCUS ${ok ? "OK" : "LOST"} ${JSON.stringify(ok ? r.f.slice(0, 5).concat(r.f.slice(-6)) : r)}`);
  });
