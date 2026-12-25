/**
 * Sign-in with Quran ID and the sync with Quran.com (scripts/qid-sync.ts), with our server's
 * /auth/quran and /qf-user routes faked: the static preview has no Worker.
 */
import { expect, test, type Page, type Route } from "@playwright/test";

interface Sent {
  method: string;
  path: string;
  body: unknown;
}

/** A fake Quran.com account holding one bookmark (1:5) and a reading place (18:10). */
async function fakeAccount(page: Page, signedIn = true) {
  const sent: Sent[] = [];
  let head = 1000;
  await page.route("**/auth/quran/me", (r) =>
    r.fulfill({ json: { enabled: true, signedIn, name: "Khaled", user: "abc123" } }),
  );
  await page.route("**/qf-user/**", async (r: Route) => {
    const req = r.request();
    const url = new URL(req.url());
    const path = url.pathname.slice("/qf-user".length);
    const body = req.postData() ? JSON.parse(req.postData()!) : null;
    sent.push({ method: req.method(), path: path + url.search, body });
    expect(req.headers()["x-kunuz-qid"]).toBe("1");
    if (path === "/v1/sync" && req.method() === "GET") {
      const first = url.searchParams.get("mutationsSince") === "0";
      return r.fulfill({
        json: {
          success: true,
          data: {
            mutations: first
              ? [
                  {
                    type: "CREATE",
                    resource: "BOOKMARK",
                    resourceId: "bm-1",
                    data: { type: "ayah", key: 1, verseNumber: 5 },
                    timestamp: 900,
                  },
                  {
                    type: "CREATE",
                    resource: "READING_SESSION",
                    resourceId: "rs-1",
                    data: { chapterNumber: 18, verseNumber: 10 },
                    timestamp: Date.now() + 60_000,
                  },
                ]
              : [],
            hasMore: false,
            lastMutationAt: head,
          },
        },
      });
    }
    if (path === "/v1/sync" && req.method() === "POST") {
      head += 1;
      const muts = (body as { mutations: { type: string }[] }).mutations;
      return r.fulfill({
        json: {
          success: true,
          data: { mutations: muts.map((_, i) => ({ resourceId: `new-${head}-${i}` })), lastMutationAt: head },
        },
      });
    }
    if (path.startsWith("/v1/streaks")) return r.fulfill({ json: { success: true, data: { days: 4 } } });
    if (path.startsWith("/v1/goals") && req.method() === "POST")
      return r.fulfill({ json: { success: true, data: { id: "goal-1" } } });
    return r.fulfill({ json: { success: true, data: {} } });
  });
  // Mark the device as signed in, as the sign-in does.
  await page.addInitScript(() => {
    if (!localStorage.getItem("kunuz:v1:qid"))
      localStorage.setItem("kunuz:v1:qid", JSON.stringify({ user: "abc123", name: "Khaled" }));
  });
  return sent;
}

test.describe("Quran ID", () => {
  test("the account row stays hidden while sign-in is off", async ({ page }) => {
    await page.route("**/auth/quran/me", (r) => r.fulfill({ json: { enabled: false, signedIn: false } }));
    await page.goto("/ar/khatma");
    await page.locator("[data-open-site-settings]").first().click();
    await expect(page.locator("details[data-site-settings] [data-qid]")).toBeHidden();
  });

  test("signed out: the settings offer sign-in with Quran ID", async ({ page }) => {
    await page.route("**/auth/quran/me", (r) => r.fulfill({ json: { enabled: true, signedIn: false } }));
    await page.goto("/en/khatma");
    await page.locator("[data-open-site-settings]").first().click();
    const row = page.locator("details[data-site-settings] [data-qid]");
    // One line in the settings; the explanation and the button come when it is opened.
    await expect(row.locator("summary")).toHaveText(/Quran\.com account/);
    await expect(row.locator("[data-qid-in]")).toBeHidden();
    expect((await row.boundingBox())!.height).toBeLessThan(80);
    await row.locator("summary").click();
    await expect(row.locator("[data-qid-in]")).toBeVisible();
    await expect(row.locator("[data-qid-in]")).toHaveText(/Sign in with Quran ID/);
  });

  test("signed in: bookmarks and the reading place come from Quran.com, new bookmarks go to it", async ({
    page,
  }) => {
    const sent = await fakeAccount(page);
    await page.goto("/ar/quran/2");
    // Pulled from the account.
    await expect
      .poll(() =>
        page.evaluate(() =>
          JSON.parse(localStorage.getItem("kunuz:v1:bookmarks") ?? "[]").map((b: { key: string }) => b.key),
        ),
      )
      .toContain("1:5");
    await expect
      .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("kunuz:v1:last-read") ?? "null")?.key))
      .toBe("18:10");
    // A new bookmark here is sent to Quran.com.
    await page.locator('[data-bookmark="2:255"]').click();
    await expect
      .poll(
        () =>
          sent.some(
            (s) =>
              s.method === "POST" &&
              s.path.startsWith("/v1/sync") &&
              JSON.stringify(s.body).includes('"key":2') &&
              JSON.stringify(s.body).includes('"verseNumber":255'),
          ),
        { timeout: 15_000 },
      )
      .toBe(true);
    // Removing it sends a delete of the id Quran.com gave it.
    await page.locator('[data-bookmark="2:255"]').click();
    await expect
      .poll(
        () =>
          sent.some(
            (s) =>
              s.method === "POST" &&
              JSON.stringify(s.body).includes('"DELETE"') &&
              JSON.stringify(s.body).includes("new-"),
          ),
        { timeout: 15_000 },
      )
      .toBe(true);
  });

  test("a bookmark removed while it is being sent is removed on Quran.com too", async ({ page }) => {
    const sent = await fakeAccount(page);
    let onItsWay = false;
    let letGo = () => {};
    const held = new Promise<void>((done) => (letGo = done));
    await page.route("**/qf-user/v1/sync**", async (r) => {
      if (r.request().method() === "POST" && !onItsWay) {
        onItsWay = true;
        await held;
      }
      return r.fallback();
    });
    await page.goto("/ar/quran/112");
    await page.locator('[data-bookmark="112:2"]').click();
    await expect.poll(() => onItsWay, { timeout: 15_000 }).toBe(true);
    await page.locator('[data-bookmark="112:2"]').click();
    letGo();
    await expect
      .poll(() => sent.some((s) => s.method === "POST" && JSON.stringify(s.body).includes('"DELETE"')), {
        timeout: 15_000,
      })
      .toBe(true);
  });

  test("signed in: the settings greet by name with the streak, and a khatma becomes a goal", async ({
    page,
  }) => {
    const sent = await fakeAccount(page);
    await page.goto("/ar/khatma");
    await page.locator("[data-open-site-settings]").first().click();
    const row = page.locator("details[data-site-settings] [data-qid]");
    await expect(row.locator("[data-qid-name]")).toBeVisible();
    await expect(row.locator("[data-qid-name]")).toHaveText("أهلًا Khaled");
    await expect(row.locator("[data-qid-streak]")).toContainText("٤");
    await page.keyboard.press("Escape");
    await page.evaluate(() => {
      localStorage.setItem("kunuz:v1:khatma", JSON.stringify({ days: 30, start: "2026-12-18", done: [] }));
      window.dispatchEvent(new CustomEvent("kunuz:storage", { detail: { key: "khatma" } }));
    });
    await expect
      .poll(() => sent.find((s) => s.method === "POST" && s.path.startsWith("/v1/goals"))?.body, {
        timeout: 15_000,
      })
      .toEqual({ type: "QURAN_PAGES", amount: 21, duration: 30, category: "QURAN" });
  });

  test("a device that never signed in asks nothing", async ({ page }) => {
    let asked = false;
    await page.route(
      "**/auth/quran/me",
      (r) => ((asked = true), r.fulfill({ json: { enabled: true, signedIn: false } })),
    );
    await page.goto("/ar/quran/1");
    await page.waitForTimeout(1500);
    expect(asked).toBe(false);
  });
});
