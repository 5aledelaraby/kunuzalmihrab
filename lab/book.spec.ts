import { test } from "@playwright/test";
const OUT = process.env.OUT!;
test.use({ storageState: { cookies: [], origins: [] } });
const shots = async (page: any, name: string) => { for (let i = 1; i < 6; i++) { await page.waitForTimeout(1500); await page.screenshot({ path: `${OUT}/${name}-${i}.jpg`, type: "jpeg", quality: 50 }); if (!(await page.locator(".tour").count())) break; await page.mouse.click(5, 330); } };
test("lesson", async ({ page }, info) => { await page.goto("/ar/tajweed/nun-sakinah"); await shots(page, info.project.name + "-lesson"); });
test("book", async ({ page }, info) => {
  await page.goto("/ar/books/riyad-salihin"); await shots(page, info.project.name + "-book");
  await page.locator(".bk-do [data-start]").click(); await page.waitForTimeout(1500); await shots(page, info.project.name + "-reading");
});
