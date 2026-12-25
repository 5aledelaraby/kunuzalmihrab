import { test } from "@playwright/test";
for (const y of [150, 162, 166, 171, 180])
  test(`bar at rest ${y}`, async ({ page }, info) => {
    await page.goto("/ar/quran/1");
    await page.waitForTimeout(1500);
    await page.evaluate((to) => window.scrollTo(0, to), y);
    await page.waitForTimeout(800);
    const l = await page.evaluate(async () => {
      const out: string[] = [];
      for (let i = 0; i < 40; i++) {
        await new Promise((r) => requestAnimationFrame(r));
        out.push(`${Math.round(scrollY)}${document.querySelector(".reader-bar")?.classList.contains("is-compact") ? "c" : "f"}`);
      }
      const flips = out.filter((x, i) => i && x !== out[i - 1]).length;
      return `flips=${flips} of 39: ${out.slice(0, 8).join(" ")}`;
    });
    console.log(`BAR ${info.project.name} rest=${y} ${l}`);
  });
