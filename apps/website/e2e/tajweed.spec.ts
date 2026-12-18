import { expect, test } from "@playwright/test";

const RULES = [
  "ghunnah",
  "ikhafa",
  "iqlab",
  "idgham_ghunnah",
  "idgham_wo_ghunnah",
  "madda_normal",
  "madda_permissible",
  "madda_obligatory",
  "madda_necessary",
  "qalaqah",
  "laam_shamsiyah",
  "ham_wasl",
  "slnt",
  "ikhafa_shafawi",
  "idgham_shafawi",
  "idgham_mutajanisayn",
  "idgham_mutaqaribayn",
];
// Quran Foundation's tajweed text, faked: every word carries every rule.
const word = RULES.map((r) => `<tajweed class=${r}>بِ</tajweed>`).join("");
const fake = JSON.stringify({
  verse: { text_uthmani_tajweed: Array(40).fill(word).join(" ") + " <span class=end>١</span>" },
});

test.describe("learn tajweed", () => {
  test.beforeEach(async ({ page }) => {
    await page.route(/verses\/by_key\//, (route) =>
      route.fulfill({ contentType: "application/json", body: fake }),
    );
  });

  test("lessons list, a lesson with examples, and the poems", async ({ page }) => {
    await page.goto("/ar/tajweed");
    await expect(page.locator(".tl-lesson")).toHaveCount(12);
    await page.locator('a[href="/ar/tajweed/nun-sakinah"]').click();
    await expect(page.locator("h1")).toHaveText("أحكام النون الساكنة والتنوين");
    await page.locator("[data-tl-examples]").first().scrollIntoViewIfNeeded();
    await expect(page.locator(".tl-ex .tl-word").first()).toBeVisible();
    await expect(page.locator(".tl-matn .tl-verse").first()).toBeVisible();
    await page.goto("/ar/tajweed/matn/jazariyya");
    await expect(page.locator(".tl-verse")).toHaveCount(109);
    await page.goto("/ar/tajweed/matn/tuhfa");
    await expect(page.locator(".tl-verse")).toHaveCount(61);
  });

  test("name the rule: an answer is marked and the score kept", async ({ page }) => {
    await page.goto("/ar/tajweed/practice?lesson=madd");
    await expect(page.locator("[data-pick]")).toHaveValue("madd");
    await page.locator(".tl-opt").first().click();
    await expect(page.locator(".tl-opt.is-right")).toHaveCount(1);
    await expect(page.locator("[data-score]")).toContainText("من ١");
    await page.locator(".tl-out .btn-primary").click();
    await expect(page.locator(".tl-opt:not([disabled])").first()).toBeVisible();
  });

  test("English page", async ({ page }) => {
    await page.goto("/en/tajweed/makharij");
    await expect(page.locator("h1")).toContainText("articulation");
  });
});
