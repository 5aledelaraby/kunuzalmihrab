import { expect, test } from "@playwright/test";

test("a story and a topic have their title in the site's face, a juz keeps the Quran's face", async ({
  page,
}) => {
  const face = async (address: string) => {
    await page.goto(address);
    return page.locator("main h1").evaluate((h) => getComputedStyle(h).fontFamily.split(",")[0]);
  };
  expect(await face("/ar/stories/adam")).toContain("IBM Plex Sans Arabic");
  expect(await face("/ar/topics/sabr")).toContain("IBM Plex Sans Arabic");
  expect(await face("/en/stories/adam")).toContain("Inter");
  expect(await face("/ar/quran/juz/1")).toContain("Amiri Quran");
});
