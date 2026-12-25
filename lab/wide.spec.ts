import { test } from "@playwright/test";
test("what is wider than the screen", async ({ page }) => {
  await page.goto("/ar/prayer"); await page.waitForTimeout(1500);
  const r = await page.evaluate(() => {
    const d = document.documentElement, over = () => d.scrollWidth - d.clientWidth, out: string[] = [`start ${over()} secure ${isSecureContext} caches ${typeof caches} N ${typeof Notification} P ${typeof (window as any).PushManager}`];
    for (const e of [...document.querySelectorAll<HTMLElement>("main section, main details, main nav, header, footer, main select, main input")]) { const o = over(); const old = e.style.display; e.style.setProperty("display", "none", "important"); if (over() < o) out.push(`${e.tagName}.${e.className} takes ${o - over()}`); e.style.display = old; }
    for (const e of document.querySelectorAll<HTMLElement>("body *")) { const b = e.getBoundingClientRect(); if (b.width && (b.left < -2 || b.right > d.clientWidth + 2)) out.push(`${e.tagName}.${e.className} ${Math.round(b.left)}..${Math.round(b.right)}`); }
    return out.slice(0, 30);
  });
  console.log("WIDE\n" + r.join("\n"));
});
