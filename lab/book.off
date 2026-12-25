import { test } from "@playwright/test";
const OUT = process.env.OUT!;
test.use({ storageState: { cookies: [], origins: [] } });
const shots = async (page: any, name: string) => { for (let i = 1; i < 6; i++) { await page.waitForTimeout(1500); await page.screenshot({ path: `${OUT}/${name}-${i}.jpg`, type: "jpeg", quality: 50 }); if (!(await page.locator(".tour").count())) break; await page.mouse.click(5, 330); } };
for (const p of ["tajweed/nun-sakinah","tajweed/madd","asmaa","adhkar","prayer","hifz","topics/sabr"]) test(p, async ({ page }, info) => { await page.goto("/ar/" + p); await shots(page, info.project.name + "-" + p.replace("/", "_")); });
