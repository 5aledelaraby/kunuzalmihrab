/**
 * Collections (scripts/qid-collections.ts) and the theme that follows the Quran.com account
 * (scripts/qid-prefs.ts), for a signed-in visitor, with our server's routes faked.
 */
import { expect, test, type Page, type Route } from "@playwright/test";

interface Sent {
  method: string;
  path: string;
  body: unknown;
}

async function signedIn(page: Page, prefs: Record<string, unknown> = {}) {
  const sent: Sent[] = [];
  await page.route("**/auth/quran/me", (r) =>
    r.fulfill({
      json: {
        enabled: true,
        signedIn: true,
        name: "Khaled",
        user: "abc123",
        scopes: ["note", "collection", "preference"],
      },
    }),
  );
  await page.route("**/qf-user/**", async (r: Route) => {
    const req = r.request();
    const url = new URL(req.url());
    const path = url.pathname.slice("/qf-user".length);
    const body = req.postData() ? JSON.parse(req.postData()!) : null;
    sent.push({ method: req.method(), path, body });
    if (path === "/v1/collections" && req.method() === "GET")
      return r.fulfill({ json: { success: true, data: [{ id: "c1", name: "آيات الصبر", count: 1 }] } });
    if (path === "/v1/collections" && req.method() === "POST")
      return r.fulfill({
        json: { success: true, data: { id: "c2", name: (body as { name: string }).name } },
      });
    if (path === "/v1/bookmarks/collections") return r.fulfill({ json: { success: true, data: [] } });
    if (path === "/v1/collections/c1")
      return r.fulfill({
        json: { success: true, data: { bookmarks: [{ id: "b1", key: 2, type: "ayah", verseNumber: 153 }] } },
      });
    if (path === "/v1/preferences" && req.method() === "GET")
      return r.fulfill({ json: { success: true, data: prefs } });
    return r.fulfill({ json: { success: true, data: {} } });
  });
  await page.route("**/qf/**", (r) => r.fulfill({ json: {} }));
  await page.addInitScript(() => {
    localStorage.setItem("kunuz:v1:qid", JSON.stringify({ user: "abc123", name: "Khaled" }));
  });
  return sent;
}

test.describe("Quran ID collections and theme", () => {
  test("an ayah is added to a collection and to a new one", async ({ page }) => {
    const sent = await signedIn(page);
    await page.goto("/ar/quran/1");
    await page.locator("#v1-4 details.ab-more > summary").click();
    await page.locator('#v1-4 [data-ayah-collections="1:4"]').click();
    const box = page.locator('#v1-4 .extra-box[data-kind="collections"]');
    await box.getByRole("checkbox", { name: "آيات الصبر" }).check();
    await expect
      .poll(() => sent.find((s) => s.path === "/v1/collections/c1/bookmarks")?.body)
      .toEqual({
        collectionId: "c1",
        key: 1,
        type: "ayah",
        verseNumber: 4,
        mushaf: 1,
      });
    await box.getByRole("textbox").fill("مجموعتي");
    await box.getByRole("button", { name: "إنشاء وحفظ الآية فيها" }).click();
    await expect(box.getByRole("checkbox", { name: "مجموعتي" })).toBeChecked();
    expect(sent.some((s) => s.method === "POST" && s.path === "/v1/collections/c2/bookmarks")).toBe(true);
  });

  test("the saved-ayahs page lists the account's collections", async ({ page }) => {
    await signedIn(page);
    await page.goto("/ar/bookmarks");
    const sec = page.locator("[data-qid-collections]");
    await expect(sec).toBeVisible();
    await sec.getByText("آيات الصبر (١)").click();
    await expect(sec.getByRole("link", { name: "سورة البقرة — الآية ١٥٣" })).toHaveAttribute(
      "href",
      "/ar/quran/2/153",
    );
  });

  test("the theme chosen on Quran.com is applied, and a change here is saved there", async ({ page }) => {
    const sent = await signedIn(page, { theme: { type: "dark" } });
    await page.goto("/ar/quran");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.evaluate(() => {
      document.querySelector<HTMLButtonElement>('[data-set-theme="light"]')?.click();
    });
    await expect
      .poll(() => sent.find((s) => s.method === "POST" && s.path === "/v1/preferences")?.body)
      .toEqual({ key: "type", value: "light", group: "theme" });
  });

  test("the reading theme, on Quran.com or left on this device, is the light one here and stays as it is there", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      localStorage.setItem("kunuz:v1:theme2", JSON.stringify("sepia"));
      localStorage.setItem("kunuz:v1:qid-prefs", JSON.stringify({ user: "abc123", theme: "sepia" }));
    });
    const sent = await signedIn(page, { theme: { type: "sepia" } });
    await page.goto("/ar/khatma");
    await expect.poll(() => sent.some((s) => s.method === "GET" && s.path === "/v1/preferences")).toBe(true);
    await page.waitForTimeout(500);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    expect(sent.filter((s) => s.method === "POST" && s.path === "/v1/preferences")).toEqual([]);
  });
});
