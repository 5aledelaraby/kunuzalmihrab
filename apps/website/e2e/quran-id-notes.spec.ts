/**
 * Notes on ayahs (scripts/qid-notes.ts) and actions on QuranReflect reflections
 * (scripts/qr-actions.ts) for a signed-in visitor, with our server's routes faked.
 */
import { expect, test, type Page, type Route } from "@playwright/test";

interface Sent {
  method: string;
  path: string;
  body: unknown;
}

async function signedIn(page: Page, scopes = ["note", "post", "comment", "user"]) {
  const sent: Sent[] = [];
  await page.route("**/auth/quran/me", (r) =>
    r.fulfill({ json: { enabled: true, signedIn: true, name: "Khaled", user: "abc123", scopes } }),
  );
  await page.route("**/qf-user/**", async (r: Route) => {
    const req = r.request();
    const url = new URL(req.url());
    const path = url.pathname.slice("/qf-user".length);
    const body = req.postData() ? JSON.parse(req.postData()!) : null;
    sent.push({ method: req.method(), path: path + url.search, body });
    if (path === "/v1/notes/count-within-range")
      return r.fulfill({ json: { success: true, data: { "1:2": 1 } } });
    if (path === "/v1/notes/by-verse/1:2")
      return r.fulfill({
        json: {
          success: true,
          data: [
            {
              id: "n1",
              body: "ملاحظة &quot;قديمة&quot;",
              createdAt: "2026-12-01T10:00:00Z",
              ranges: ["1:2-1:2"],
            },
          ],
        },
      });
    if (path === "/v1/notes" && req.method() === "POST")
      return r.fulfill({
        json: {
          success: true,
          data: {
            id: "n2",
            body: (body as { body: string }).body,
            ranges: ["1:2-1:2"],
            publication: { status: "published" },
            attachedEntities: [{ entityType: "reflection" }],
          },
        },
      });
    if (path === "/qr/v1/posts/77/toggle-like") return r.fulfill({ json: { success: true, liked: true } });
    if (path === "/qr/v1/posts/77/comments")
      return r.fulfill({ json: { comments: [{ body: "جزاكم الله خيرا", author: { firstName: "Ali" } }] } });
    if (path === "/qr/v1/comments")
      return r.fulfill({ status: 201, json: { success: true, comment: { body: "تعليق جديد" } } });
    return r.fulfill({ json: { success: true, data: [] } });
  });
  await page.addInitScript(() => {
    localStorage.setItem("kunuz:v1:qid", JSON.stringify({ user: "abc123", name: "Khaled" }));
  });
  return sent;
}

/** The static preview has no /qf proxy: answer the counts and the reflections feed. */
async function fakeContent(page: Page) {
  await page.route("**/qf/**", (r) => {
    const u = new URL(r.request().url());
    if (u.pathname === "/qf/ayah-counts")
      return r.fulfill({
        json: {
          answers: {},
          hadith: {},
          qiraat: {},
          reflections: {
            pages: 1,
            data: [{ verified: true, languageId: 1, references: [{ chapterId: 1, from: 2, to: 2 }] }],
          },
        },
      });
    if (u.pathname.includes("quran-reflect"))
      return r.fulfill({
        json: {
          pages: 1,
          data: [
            {
              id: 77,
              authorId: "8dc6cbef-f6b1-4505-b9c1-fe2e4d48bf8a",
              body: "تدبّر في الحمد",
              languageId: 1,
              likesCount: 3,
              commentsCount: 1,
              author: { firstName: "موسوعة", verified: true },
              references: [{ chapterId: 1, from: 2, to: 2 }],
            },
          ],
        },
      });
    return r.fulfill({ json: {} });
  });
}

test.describe("Quran ID notes and reflections", () => {
  test("a signed-in visitor sees, writes and publishes notes on an ayah", async ({ page }) => {
    const sent = await signedIn(page);
    await fakeContent(page);
    await page.goto("/ar/quran/1");
    const btn = page.locator('#v1-2 [data-notes="1:2"]');
    await expect(btn).toHaveText("ملاحظاتي (١)");
    await btn.click();
    const box = page.locator('#v1-2 .extra-box[data-kind="notes"]');
    await expect(box).toContainText('ملاحظة "قديمة"');
    await box.locator("textarea").fill("ملاحظتي الجديدة على الآية");
    await box.getByRole("checkbox").check();
    await box.getByRole("button", { name: "حفظ" }).click();
    await expect(box).toContainText("ملاحظتي الجديدة على الآية");
    await expect(btn).toHaveText("ملاحظاتي (٢)");
    const post = sent.find((s) => s.method === "POST" && s.path === "/v1/notes")!;
    expect(post.body).toEqual({ body: "ملاحظتي الجديدة على الآية", saveToQR: true, ranges: ["1:2-1:2"] });
  });

  test("the «⋯» menu opens notes; an older sign-in is asked to sign in again", async ({ page }) => {
    await signedIn(page, []);
    await fakeContent(page);
    await page.goto("/ar/quran/1");
    await page.locator("#v1-3 details.ab-more > summary").click();
    await page.locator('#v1-3 [data-ayah-notes="1:3"]').click();
    await expect(page.locator('#v1-3 .extra-box[data-kind="notes"]')).toContainText(
      "سجّل الدخول بحساب Quran ID مرة أخرى",
    );
  });

  test("what is under the ayahs is asked for once, and only after the reader moves", async ({ page }) => {
    await fakeContent(page);
    const asked: string[] = [];
    page.on("request", (r) => {
      const { pathname } = new URL(r.url());
      if (/ayah-counts|count_within_range|posts\/feed/.test(pathname)) asked.push(pathname);
    });
    await page.goto("/ar/quran/1");
    await page.waitForTimeout(1500);
    expect(asked).toEqual([]);
    await page.mouse.move(40, 40);
    await expect(page.locator('#v1-2 [data-extra="reflect"]')).toBeVisible();
    expect(asked).toEqual(["/qf/ayah-counts"]);
  });

  test("a signed-in visitor can like and comment on a reflection", async ({ page }) => {
    const sent = await signedIn(page);
    await fakeContent(page);
    await page.goto("/ar/quran/1");
    await page.mouse.move(40, 40);
    await page.locator('#v1-2 [data-extra="reflect"]').click();
    const box = page.locator('#v1-2 .extra-box[data-kind="reflect"]');
    await expect(box).toContainText("تدبّر في الحمد");
    await box.getByRole("button", { name: "أعجبني (٣)" }).click();
    await expect(box.getByRole("button", { name: "أعجبك (٤)" })).toBeVisible();
    await box.getByRole("button", { name: "التعليقات (١)" }).click();
    await expect(box).toContainText("جزاكم الله خيرا");
    await box.locator(".qr-comments textarea").fill("تعليق جديد");
    await box.getByRole("button", { name: "إرسال" }).click();
    await expect(box.getByRole("button", { name: "التعليقات (٢)" })).toBeVisible();
    expect(sent.find((s) => s.path === "/qr/v1/comments")?.body).toEqual({
      postId: 77,
      body: "تعليق جديد",
      isPrivate: false,
    });
  });
});
