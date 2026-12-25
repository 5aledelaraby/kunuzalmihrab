import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { ayahs, choose, openReciters } from "./helpers";

test.describe("layout, language and SEO", () => {
  test("root redirects to Arabic, which is RTL", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/ar$/);
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    await expect(page).toHaveTitle(/كنوز المحراب/);
  });

  test("English is LTR and links to its Arabic alternate", async ({ page }) => {
    await page.goto("/en/quran/2");
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/en\/quran\/2$/);
    await expect(page.locator('link[hreflang="ar"]')).toHaveAttribute("href", /\/ar\/quran\/2$/);
    await expect(page.locator('link[hreflang="x-default"]')).toHaveAttribute("href", /\/ar\/quran\/2$/);
    await expect(page.locator('script[type="application/ld+json"]').first()).toBeAttached();
  });

  test("non-production builds are not indexable", async ({ page, request }) => {
    await page.goto("/ar");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /");
  });

  test("sitemaps are generated", async ({ request }) => {
    const index = await (await request.get("/sitemap-index.xml")).text();
    expect(index).toContain("sitemap-quran.xml");
    const quran = await (await request.get("/sitemap-quran.xml")).text();
    expect(quran).toContain("/ar/quran/114</loc>");
    expect(quran).toContain('hreflang="en"');
  });

  test("language switch keeps the page", async ({ page }) => {
    await page.goto("/ar/quran/18");
    await page.locator("header .lang-pick > summary").click();
    await page.locator('header .lang-sheet a[hreflang="fr"]').click();
    await expect(page).toHaveURL(/\/fr\/quran\/18$/);
    await page.locator("header .lang-pick > summary").click();
    await page.locator('header .lang-sheet a[hreflang="en"]').click();
    await expect(page).toHaveURL(/\/en\/quran\/18$/);
  });

  test("unknown pages show the 404 page", async ({ page }) => {
    const res = await page.goto("/ar/does-not-exist");
    expect(res?.status()).toBe(404);
    await expect(page.locator("h1")).toContainText("الصفحة غير موجودة");
  });
});

test.describe("Quran reading", () => {
  test("Al-Fatihah renders exactly the verified text", async ({ page }) => {
    await page.goto("/ar/quran/1");
    const rendered = await page.locator('.ayah-text[data-script="uthmani"] .t').allTextContents();
    const expected = ayahs.filter((a) => a.surah === 1).map((a) => a.textUthmani);
    expect(rendered).toEqual(expected);
  });

  test("bismillah comes from the dataset and is omitted for At-Tawbah", async ({ page }) => {
    await page.goto("/ar/quran/2");
    await expect(page.locator(".bismillah")).toHaveText(ayahs[0]!.textUthmani);
    await page.goto("/ar/quran/9");
    await expect(page.locator(".bismillah")).toHaveCount(0);
  });

  test("surah list filters by name without diacritics", async ({ page }) => {
    await page.goto("/ar/quran");
    await expect(page.locator("#surah-list > li:visible")).toHaveCount(114);
    await page.fill("#surah-filter", "الكهف");
    await expect(page.locator("#surah-list > li:visible")).toHaveCount(1);
    await page.locator("#surah-list > li:visible a").click();
    await expect(page).toHaveURL(/\/ar\/quran\/18$/);
  });

  test("the back button returns to the page before, or goes up a level when there is none", async ({
    page,
    context,
  }) => {
    await page.goto("/ar/reciters");
    await page.locator(".site-footer a[href='/ar/asmaa']").click();
    await expect(page).toHaveURL(/\/ar\/asmaa$/);
    await page.locator("[data-back]").click();
    await expect(page).toHaveURL(/\/ar\/reciters$/);

    const direct = await context.newPage();
    await direct.goto("/ar/quran/112");
    await direct.locator("[data-back]").click();
    await expect(direct).toHaveURL(/\/ar\/quran$/);
  });

  test("mushaf page and juz navigation come from the data", async ({ page }) => {
    await page.goto("/ar/quran/page/604");
    await expect(page.locator(".surah-divider")).toHaveCount(3);
    await page.goto("/ar/quran/juz/30");
    await expect(page.locator("[data-verse]").last()).toHaveAttribute("data-verse", "114:6");
    await page.locator('a[rel="prev"]').click();
    await expect(page).toHaveURL(/\/juz\/29$/);
  });

  test("the juz pages are in the reader's language", async ({ page }) => {
    await page.goto("/id/quran/juz");
    await expect(page.locator(".juz-list a")).toHaveCount(30);
    await page.locator(".juz-list a").last().click();
    await expect(page).toHaveURL(/\/id\/quran\/juz\/30$/);
    await expect(page.locator("h1")).toHaveText("Juz 30 (Juz Amma)");
    await expect(page.locator("[data-verse]").last()).toHaveAttribute("data-verse", "114:6");
  });

  test("bookmarks persist and appear in the library", async ({ page }) => {
    await page.goto("/ar/quran/2");
    const btn = page.locator('[data-bookmark="2:255"]');
    await btn.click();
    await expect(btn).toHaveAttribute("aria-pressed", "true");
    await page.reload();
    await expect(page.locator('[data-bookmark="2:255"]')).toHaveAttribute("aria-pressed", "true");
    await page.goto("/ar/library");
    await expect(page.locator(".library")).toContainText("٢:٢٥٥");
  });

  test("reading settings change font size, mode and script", async ({ page }) => {
    await page.goto("/en/quran/1");
    // The reading settings live in one panel.
    await page.locator("[data-open-settings]").click();
    await page.locator('[data-font="0.1"]').click();
    await expect(page.locator("html")).toHaveAttribute("style", /--quran-scale: 1.1/);
    await page.locator('[data-reader-mode="arabic"]').click();
    await expect(page.locator(".ayah-translation").first()).toBeHidden();
    await page.locator('[data-reader-script="simple"]').click();
    await expect(page.locator('.ayah-text[data-script="simple"]').first()).toBeVisible();
    await page.reload();
    await expect(page.locator(".ayah-translation").first()).toBeHidden();
    // Back closes the panel without leaving the page.
    await page.locator("[data-open-settings]").click();
    await page.goBack();
    await expect(page.locator("[data-settings]")).not.toHaveAttribute("open", "");
    await expect(page).toHaveURL(/\/en\/quran\/1$/);
  });
});

test.describe("reciters", () => {
  test("directory filters by name and riwayah", async ({ page }) => {
    await page.goto("/ar/reciters");
    const all = await page.locator("#rlist > li:visible").count();
    expect(all).toBeGreaterThan(100);
    await page.fill("#rq", "العفاسي");
    await expect(page.locator("#rlist > li:visible")).toHaveCount(1);
    await page.fill("#rq", "");
    const riwayah = page.locator("#rw option").nth(2);
    await choose(page, "#rw", (await riwayah.getAttribute("value")) ?? "");
    expect(await page.locator("#rlist > li:visible").count()).toBeLessThan(all);
  });

  test("favourite reciter shows in the library", async ({ page }) => {
    await page.goto("/ar/reciters/123");
    await page.locator("[data-fav-reciter]").click();
    await expect(page.locator("[data-fav-reciter]")).toHaveAttribute("aria-pressed", "true");
    await page.goto("/ar/library");
    await expect(page.locator(".library")).toContainText("العفاسي");
  });
});

test.describe("search (API)", () => {
  test("finds verses without diacritics and links to them", async ({ page }) => {
    await page.goto("/ar/search");
    await page.fill("#sq", "قل هو الله احد");
    await page.locator(".search-form button[type=submit]").click();
    await expect(page.getByTestId("result-count")).toBeVisible();
    const first = page.locator(".results li").first();
    await expect(first).toContainText("١١٢:١");
    await first.locator("a").click();
    await expect(page).toHaveURL(/\/ar\/quran\/112\/1$/);
    // «Back» shows the search again, not the ayah under the search's address.
    await page.goBack();
    await expect(page).toHaveURL(/\/ar\/search\?q=/);
    await expect(page.locator(".results li").first()).toContainText("١١٢:١");
  });

  test("shows a clear error when the API is unreachable", async ({ page }) => {
    await page.route("**/v1/search**", (r) => r.abort("connectionrefused"));
    await page.goto("/en/search?q=mercy");
    await expect(page.locator(".notice")).toContainText("could not be reached");
  });
});

test.describe("accessibility and mobile", () => {
  for (const path of [
    "/ar",
    "/ar/quran/1",
    "/en/quran/2",
    "/ar/reciters",
    "/ar/reciters/123",
    "/ar/quran/juz",
    "/en/encyclopedia",
    "/ar/sources",
    "/ar/hifz",
    "/en/reciters",
    "/en/search",
    "/ar/qibla",
    "/ar/prayer",
    "/ar/hijri",
    "/ar/media",
    "/ur/adhkar",
    "/ar/adhkar/sabah",
    "/ar/asmaa/ar-razzaq",
    "/en/duas/yunus",
    "/ar/topics",
  ]) {
    test(`no serious axe violations on ${path}`, async ({ page }) => {
      await page.goto(path);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(serious.map((v) => `${v.id}: ${v.nodes.length} × ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
    });

    test(`no horizontal overflow on ${path}`, async ({ page }) => {
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(1);
    });
  }
});

test.describe("the icons of the home page", () => {
  test("come in when their section is reached, on every visit, and rest while it is away", async ({
    page,
  }) => {
    const groups = page.locator("main .tile-group");
    const shown = () =>
      groups
        .first()
        .locator("li")
        .first()
        .evaluate((li) => getComputedStyle(li).opacity);
    const resting = (n: number) =>
      groups
        .nth(n)
        .locator(".cicon")
        .first()
        .evaluate((icon) => getComputedStyle(icon).animationPlayState);
    // A short screen, so that the section starts below it.
    await page.setViewportSize({ width: 390, height: 600 });
    await page.goto("/ar");
    for (const visit of ["first", "second"]) {
      await expect.poll(shown, visit).toBe("0");
      await expect.poll(() => resting(3), visit).toBe("paused");
      await groups.first().evaluate((group) => group.scrollIntoView());
      await expect.poll(shown, visit).toBe("1");
      await expect.poll(() => resting(0), visit).toBe("running");
      if (visit === "second") break;
      await page.locator("main .tile", { hasText: "المصحف" }).click();
      await expect(page).toHaveURL(/quran\/page\/1$/);
      await page.locator(".site-header a[href='/ar']").first().click();
      await expect(page).toHaveURL(/\/ar$/);
    }
    // Back to the place where the section was: it is there at once, not held back again.
    await groups.nth(1).locator(".tile").first().click();
    await expect(page).toHaveURL(/hifz$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/ar$/);
    await expect(groups.first()).toBeAttached();
    await expect(page.locator("html")).not.toHaveAttribute("data-tiles", "pending");
    await expect.poll(shown).toBe("1");
  });
});

test.describe("search suggestions (API)", () => {
  test("suggest surahs and reciters despite typos", async ({ page }) => {
    await page.goto("/en/search");
    await page.fill("#sq", "albaqara");
    const first = page.locator(".suggestions a").first();
    await expect(first).toHaveAttribute("href", "/en/quran/2");
    await page.fill("#sq", "مشارى العفاسى");
    await expect(page.locator('.suggestions a[data-kind="reciter"]').first()).toHaveAttribute(
      "href",
      "/en/reciters/123",
    );
  });
});

test.describe("follow along and offline audio", () => {
  const tone = Buffer.from(
    // 1 second of silence as MP3 is not needed: the audio element only has to report progress.
    "SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4Ljc2LjEwMAAAAAAAAAAAAAAA//tQxAADB8AhSmxhIIEVCSiJrDCQBTcu3UrAIwUdkRgQbFAZC1CQEwTJ9mjRvBA4UOLD8nKVOWfh+UlK3z/177OXrfOdKl7pyn3Xf//WreyTRUoAWgBgkOAGbZHBgG1OF6zM82DWbZaUmMBptgQhGjsyYqc9ae9XFz280948NMBWInljyzsNRFLPWdnZGWrddDsjK1unuSrVN9jJsK8KuQtQCtMBjCEtImISdNKJOopIpBFpNSMbIHCSRpRR5iakjTiyzLhchUUBwCgyKiweBv/7UsQbg8isVNoMPMjAAAA0gAAABEVFGmgqK////9bP/6XCykxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq",
    "base64",
  );
  const timing = {
    recitation: 0,
    surah: 1,
    ayahs: Array.from({ length: 7 }, (_, i) => ({ ayah: i + 1, start: i * 400, end: (i + 1) * 400 })),
  };

  test("highlights the ayah being recited and offers a download", async ({ page }) => {
    await page.route("**/audio-timing/**", (r) => r.fulfill({ json: timing }));
    await page.route("https://*.mp3quran.net/**", (r) =>
      r.fulfill({ body: tone, contentType: "audio/mpeg" }),
    );
    await page.route("**/offline-audio/**", (r) =>
      r.fulfill({
        body: tone,
        headers: { "content-type": "audio/mpeg", "content-length": String(tone.length) },
      }),
    );
    await page.goto("/ar/quran/1");
    // Drive the follow-along directly: the player sends the same event while playing.
    await page.evaluate(() =>
      window.dispatchEvent(
        new CustomEvent("kunuz:audio-time", { detail: { recitationId: 123, surah: 1, ms: 1000 } }),
      ),
    );
    await expect(page.locator(".ayah.is-reciting")).toHaveAttribute("id", "v1-3");
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("kunuz:audio-time", { detail: null })));
    await expect(page.locator(".ayah.is-reciting")).toHaveCount(0);

    await page.locator("[data-open-settings]").click();
    const download = page.locator("[data-offline-download]");
    await expect(download).toBeVisible();
    await download.click();
    await expect(page.locator("[data-offline-remove]")).toBeVisible();
    await expect(download).toContainText("متاحة بدون إنترنت");
    await page.locator("[data-offline-remove]").click();
    await expect(page.locator("[data-offline-remove]")).toBeHidden();
  });

  test("a download goes on, and says so, after turning to another page and back", async ({ page }) => {
    let finish = () => {};
    const held = new Promise<void>((done) => (finish = done));
    await page.route("**/offline-audio/**", async (r) => {
      await held;
      await r.fulfill({ body: tone, contentType: "audio/mpeg" });
    });
    await page.goto("/ar/quran/112");
    const download = page.locator("[data-offline-download]");
    await page.locator("[data-open-settings]").click();
    await download.click();
    await expect(download).toBeDisabled();
    await page.keyboard.press("Escape");
    await page.locator(".site-footer a[href='/ar/asmaa']").click();
    await expect(page).toHaveURL(/\/ar\/asmaa$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/ar\/quran\/112$/);
    await expect(download).toContainText("جارٍ التحميل");
    await expect(download).toBeDisabled();
    finish();
    await expect(download).toContainText("متاحة بدون إنترنت");
  });

  test("a surah's last line stays inside the page: a full one is spread, a short one centred", async ({
    page,
  }) => {
    const letters = "م".repeat(4);
    const line = (n: number, words: number) =>
      Array.from({ length: words }, (_, i) => ({
        page_number: 604,
        line_number: n,
        position: i + 1,
        char_type_name: "word",
        code_v2: letters,
        text_qpc_hafs: letters,
      }));
    let words = 3;
    await page.route("**/fonts/quran/**", (r) => r.abort());
    await page.route("**/qf/verses/by_page/604**", (r) =>
      r.fulfill({
        json: {
          verses: [
            { verse_key: "112:1", words: line(3, 8) },
            { verse_key: "112:4", words: line(4, words) },
          ],
        },
      }),
    );
    const last = page.locator("[data-mushaf] .mushaf-line:has(.mw)").last();
    const past = () =>
      last.evaluate((row) => {
        const edge = row.getBoundingClientRect();
        const all = [...row.children].map((w) => w.getBoundingClientRect());
        return Math.max(
          edge.left - Math.min(...all.map((r) => r.left)),
          Math.max(...all.map((r) => r.right)) - edge.right,
        );
      });
    const open = async () => {
      await page.goto("/ar/quran/112");
      await page.locator("[data-view-switch] [data-view=mushaf]:visible").first().click();
      await expect(last.locator(".mw")).toHaveCount(words);
    };
    await open();
    await expect(last).toHaveClass(/is-short/);
    expect(await past()).toBeLessThan(0);
    // As many words as fit with no room between them.
    words = await last.evaluate((row) => {
      const word = document.createRange();
      word.selectNodeContents(row.firstElementChild!);
      return Math.floor(row.clientWidth / word.getBoundingClientRect().width);
    });
    await open();
    await expect(last).not.toHaveClass(/is-short/);
    expect(await past()).toBeLessThan(1);
  });

  test("tafsir from the mushaf shows the ayah with its tafsir", async ({ page }) => {
    const word = (verse: number) => ({
      page_number: 604,
      line_number: 2 + verse,
      position: 1,
      char_type_name: "word",
      code_v2: "ا",
      text_qpc_hafs: "ا",
    });
    await page.route("**/qf/verses/by_page/604**", (r) =>
      r.fulfill({ json: { verses: [1, 2, 3, 4].map((v) => ({ verse_key: `112:${v}`, words: [word(v)] })) } }),
    );
    await page.goto("/ar/quran/112");
    await page.locator("[data-view-switch] [data-view=mushaf]:visible").first().click();
    await expect(page.locator("#v112-3")).toBeHidden();
    await page.locator(".mw[data-key='112:3']").click();
    await page.locator("[data-bar-tafsir]").click();
    await expect(page.locator("#v112-3")).toBeInViewport();
    await expect(page.locator("[data-mushaf-bar]")).toBeHidden();
    await expect(page).toHaveURL(/\/ar\/quran\/112$/);
  });
});

test.describe("reciter picker and listening from an ayah", () => {
  test("lists recitations with follow-along first and remembers the choice", async ({ page }) => {
    await page.route("**/audio-timing/reads.json", (r) => r.fulfill({ json: { recitations: [123] } }));
    await page.goto("/ar/quran/36");
    const picker = page.locator("[data-recitation-picker]");
    const groups = (await openReciters(page)).locator("[role=group]");
    // Quran.com recitations (word by word) first, then ayah follow-along, then the rest.
    await expect(groups.locator(".sl-title")).toHaveText([
      "مع تتبّع كلمة بكلمة (Quran.com)",
      "مع تتبّع الآيات",
      "تلاوات أخرى",
    ]);
    await expect(groups.nth(1).locator("[role=option]")).toHaveCount(1);
    expect(await groups.locator("[role=option]").count()).toBeGreaterThan(50);
    const other = groups.nth(2).locator("[role=option]").first();
    const id = await other.getAttribute("data-value");
    await other.click();
    await expect(picker).toHaveAttribute("data-value", id ?? "");
    await page.reload();
    await expect(picker).toHaveAttribute("data-value", id ?? "");
  });

  test("finds a reciter by a part of the name", async ({ page }) => {
    await page.goto("/ar/quran/38");
    const sheet = await openReciters(page);
    const search = sheet.getByRole("searchbox", { name: "ابحث عن قارئ" });
    const shown = sheet.locator("[role=option]:visible");
    const all = await shown.count();
    for (const typed of ["المنشاوى", "منشاوي", "Minshawi"]) {
      await search.fill(typed);
      await expect(shown.first()).toContainText("المنشاوي");
      expect(await shown.count()).toBeLessThan(15);
    }
    // One reciter, several recitations: each row says which one it is.
    await search.fill("عبدالباسط مجود");
    await expect(shown.first()).toContainText("عبد الباسط عبد الصمد");
    await expect(shown.first()).toContainText("مجود");
    await search.fill("زززز");
    await expect(shown).toHaveCount(0);
    await expect(sheet.getByRole("status")).toHaveText("لا يوجد قارئ مطابق");
    await search.fill("");
    await expect(shown).toHaveCount(all);
  });

  test("the reciter list works from the keyboard, and Back closes only the list", async ({ page }) => {
    await page.goto("/en/quran/38");
    const picker = page.locator("[data-recitation-picker]");
    const button = picker.locator("summary");
    await expect(button).toBeVisible();
    await button.focus();
    await page.keyboard.press("Enter");
    const sheet = picker.getByRole("dialog");
    await expect(sheet).toBeVisible();
    await expect(sheet.locator("[aria-selected=true]")).toBeInViewport();
    const search = sheet.getByRole("searchbox");
    await search.fill("basit");
    await page.keyboard.press("ArrowDown");
    const row = sheet.locator("[role=option]:focus");
    await expect(row).toContainText(/abdul ?bas[ei]t/i);
    const id = await row.getAttribute("data-value");
    await page.keyboard.press("Enter");
    await expect(sheet).toBeHidden();
    await expect(picker).toHaveAttribute("data-value", id ?? "");
    await expect(button).toBeFocused();

    await button.click();
    await expect(sheet).toBeVisible();
    // The list is whole again at the next opening.
    await expect(search).toHaveValue("");
    await page.goBack({ waitUntil: "commit" });
    await expect(sheet).toBeHidden();
    await expect(page).toHaveURL(/\/en\/quran\/38$/);
  });

  test("starts the surah at the chosen ayah when timing exists", async ({ page }) => {
    const timing = {
      recitation: 123,
      surah: 1,
      ayahs: Array.from({ length: 7 }, (_, i) => ({ ayah: i + 1, start: i * 4000, end: (i + 1) * 4000 })),
    };
    const tone = readFileSync(new URL("./fixtures/tone-30s.mp3", import.meta.url));
    await page.route("**/audio-timing/123/1.json", (r) => r.fulfill({ json: timing }));
    // Serve byte ranges like the real CDN, so the player can seek.
    await page.route("https://*.mp3quran.net/**", (r) => {
      const m = /bytes=(\d+)-(\d*)/.exec(r.request().headers()["range"] ?? "");
      if (!m)
        return r.fulfill({ body: tone, headers: { "content-type": "audio/mpeg", "accept-ranges": "bytes" } });
      const start = Number(m[1]);
      const end = m[2] ? Number(m[2]) : tone.length - 1;
      return r.fulfill({
        status: 206,
        body: tone.subarray(start, end + 1),
        headers: {
          "content-type": "audio/mpeg",
          "accept-ranges": "bytes",
          "content-range": `bytes ${start}-${end}/${tone.length}`,
        },
      });
    });
    await page.goto("/ar/quran/1");
    await page.locator('[data-play-ayah="1:4"]').click();
    // Ayah 4 starts at 12 s in this timing.
    await expect
      .poll(() => page.getByTestId("audio").evaluate((a: HTMLAudioElement) => a.currentTime), {
        timeout: 10_000,
      })
      .toBeGreaterThanOrEqual(12);
  });
});

test.describe("daily tools", () => {
  test("adhkar counters and the tasbih count and remember", async ({ page }) => {
    await page.goto("/ar/adhkar");
    const first = page.locator("[data-dhikr]").first();
    await first.click();
    await expect(first).toHaveAttribute("data-done", "");
    for (let i = 0; i < 3; i++) await page.locator("[data-tap]").click();
    await expect(page.locator("[data-count]")).toHaveText("٣");
    await page.reload();
    await expect(page.locator("[data-count]")).toHaveText("٣");
    await page.locator("[data-reset]").click();
    await expect(page.locator("[data-count]")).toHaveText("٠");
  });
});

test("an old address of the Quran leads to its place now", async ({ request }) => {
  for (const [from, to] of [
    ["/quran", "/ar/quran"],
    ["/quran/17", "/ar/quran/17"],
    ["/quran/17/10", "/ar/quran/17/10"],
    ["/quran/2/286", "/ar/quran/2/286"],
    ["/quran/page/604", "/ar/quran/page/604"],
    ["/zh/quran/juz/__JUZ__", "/zh/quran/juz"],
    ["/en/quran/page/__PAGE__", "/en/quran/page/1"],
  ] as const) {
    const moved = await request.get(from, { maxRedirects: 0 });
    expect(moved.status(), from).toBe(301);
    expect(new URL(moved.headers()["location"]!, "http://localhost").pathname, from).toBe(to);
    expect((await request.get(to)).status(), to).toBe(200);
  }
});

test("ayah video maker opens with its canvas and controls", async ({ page }) => {
  await page.goto("/ar/media");
  await expect(page.locator("h1")).toContainText("فيديو");
  await expect(page.locator("[data-canvas]")).toBeVisible();
  await expect(page.locator("[data-surah] option")).toHaveCount(114);
  await page.locator('[data-tab="bg"]').click();
  await expect(page.locator('[data-group="bg"] [data-v]')).toHaveCount(9);
});

test("games hub lists the games, which-surah and ayah-count ask a question", async ({ page }) => {
  await page.goto("/ar/games");
  await expect(page.locator(".game-card")).toHaveCount(3);
  await page.goto("/ar/games/which-surah");
  await expect(page.locator("[data-options] .opt")).toHaveCount(4);
  await page.locator("[data-options] .opt").first().click();
  await expect(page.locator("[data-next]")).toBeVisible();
  await page.goto("/ar/games/ayah-count");
  await expect(page.locator("[data-options] .opt")).toHaveCount(4);
  await page.locator("[data-options] .opt").first().click();
  await expect(page.locator("[data-next]")).toBeVisible();
  await expect(page.locator("[data-result]")).toContainText("آي");
});

test("topics page groups topics and a surah index sorts by ayah count", async ({ page }) => {
  await page.goto("/ar/topics");
  await expect(page.locator(".t-group").first()).toBeVisible();
  await page.goto("/en/topics/alma");
  await expect(page.locator("h1")).toHaveText("Quran verses about water");
  await expect(page.locator(".topic-answers")).toContainText("Which surahs mention water?");
  await page.goto("/ar/quran/fahras");
  await page.locator("[data-sort]").selectOption("ayahs-desc");
  await expect(page.locator("[data-fx] tbody tr").first()).toHaveAttribute("data-no", "2");
});

test("memorization: similar ayahs, exercises, a random place, and the memorization map", async ({ page }) => {
  await page.goto("/ar/hifz");
  await choose(page, "[data-surah]", "2");
  await choose(page, "[data-from]", "47");
  await choose(page, "[data-to]", "52");
  // Al-Baqarah 49 resembles Al-A'raf 141 and Ibrahim 6: the words that differ are coloured.
  const li = page.locator('[data-learn-list] li[data-i="2"]');
  await li.locator(".hz-sim-btn").click();
  await expect(li.locator(".hz-sim-item").first()).toContainText("الأعراف");
  await expect(li.locator(".hz-diff").first()).toBeVisible();

  await page.click('[data-tab="test"]');
  await page.click("[data-group=tmode] [data-v=quiz]");
  await page.click("[data-start-test]");
  await expect(page.locator("[data-quiz-options] button").first()).toBeVisible();
  for (let i = 0; i < 12; i++) {
    if (await page.locator("[data-result]").isVisible()) break;
    const opts = page.locator("[data-quiz-options] button");
    if ((await page.locator("[data-quiz-kind]").textContent())?.includes("رتّب")) {
      const n = await opts.count();
      for (let k = 0; k < n; k++) await opts.nth(k).click();
      await page.click("[data-quiz-check]");
    } else await opts.first().click();
    await expect(page.locator("[data-quiz-feedback]")).toContainText(/أحسنت|الصحيحة/);
    await page.click("[data-quiz-next]");
  }
  await expect(page.locator("[data-result-score]")).toContainText("من ١٠");

  // Three ayahs from a random place, in the way chosen (exercises here).
  await page.click("[data-random-test]");
  await expect(page.locator("[data-quiz-progress]")).toContainText("سؤال ١ من");

  await page.click('[data-tab="progress"]');
  await expect(page.locator("[data-hifz-map] button")).toHaveCount(114);
  await expect(page.locator('[data-heatmap] .hz-heat-cell:not([data-l="0"])')).toHaveCount(1);
  // A surah on the map opens it to memorize.
  await page.locator("[data-hifz-map] button").nth(17).click();
  await expect(page.locator("[data-surah]")).toHaveValue("18");
  await expect(page.locator('[data-pane="learn"]')).toBeVisible();
});

test("memorization: tap to reveal, rate each ayah, and see progress and the daily plan", async ({ page }) => {
  await page.goto("/ar/hifz");
  await choose(page, "[data-surah]", "112");
  await expect(page.locator("[data-learn-list] li[data-i]")).toHaveCount(4);
  await expect(page.locator("[data-learn-list] .hz-sep")).toHaveText("سورة الإخلاص");
  await page.click('[data-tab="test"]');
  await page.click("[data-group=tmode] [data-v=reveal]");
  await page.click("[data-start-test]");
  await expect(page.locator("[data-reveal]")).toBeVisible();
  // Every word hidden but the first of each ayah.
  await expect(page.locator("[data-reveal-text] .hz-w")).toHaveCount(15);
  await expect(page.locator("[data-reveal-text] .is-masked")).toHaveCount(11);
  // One tap reveals a word (a peek); tapping an ayah's end sign uncovers it to be rated.
  await page.locator('[data-reveal-text] .hz-w[data-a="0"].is-masked').first().click();
  await expect(page.locator("[data-reveal-text] .is-masked")).toHaveCount(10);
  for (const [a, q] of [
    [0, 2],
    [1, 3],
    [2, 1],
    [3, 0],
  ]) {
    await page.click(`[data-reveal-text] .hz-end[data-a="${a}"]`);
    await expect(page.locator("[data-reveal-rate]")).toBeVisible();
    await page.click(`[data-reveal-rate] [data-q="${q}"]`);
  }
  await page.click("[data-reveal-finish]");
  // Only «forgot it» is a miss; «hard» comes back for review sooner.
  await expect(page.locator("[data-result-score]")).toContainText("الصحيح ٣ من ٤");
  await expect(page.locator("[data-result-wrong]")).toContainText("نسيتها");
  await expect(page.locator('[data-stat="memorized"]')).toHaveText("٣");
  await page.click("[data-group=tmode] [data-v=type]");
  await page.click("[data-again]");
  await page.fill("[data-type]", "قل هو الله أحد");
  await page.click("[data-type-check]");
  await expect(page.locator("[data-score]")).toContainText("١٠٠٪");
  await expect(page.locator("[data-test-words] .hz-ok")).toHaveCount(4);
  // A goal (Juz Amma from its end) gives today's portion.
  await page.click('[data-tab="plan"]');
  await page.click("[data-add-goal]");
  await expect(page.locator("[data-goals] .hz-goal")).toHaveCount(1);
  await expect(page.locator("[data-goals] .hz-goal-today")).toContainText("الناس");
  // The session is in the history; the badge for the first ayah is earned.
  await page.click('[data-tab="progress"]');
  await expect(page.locator("[data-sessions] li").first()).toContainText("اكشف بالضغط");
  await expect(page.locator("[data-badges] li.is-earned").first()).toContainText("أول آية");
  await page.reload();
  // The way of reciting chosen last time is kept.
  await expect(page.locator("[data-group=tmode] [data-v=type]")).toHaveAttribute("aria-pressed", "true");
});

test("a stylesheet that was missing for a moment (a new version going up) is asked for again", async ({
  page,
}) => {
  let asked = 0;
  await page.route(/\/_astro\/Base\.[^/]*\.css/, (route) =>
    ++asked <= 2 ? route.fulfill({ status: 404, body: "" }) : route.continue(),
  );
  await page.goto("/ar/khatma");
  // Without the site's styles this link shows as a plain line at the top.
  await expect(page.locator(".skip-link")).toHaveCSS("position", "absolute");
  expect(asked).toBeGreaterThan(2);
});

test.describe("without internet", () => {
  test("a page opened before opens again, with its pictures; another one says it is not saved", async ({
    page,
    context,
  }) => {
    await page.goto("/ar");
    // Production pages register it themselves; test builds do not.
    await page.evaluate(async () => {
      await navigator.serviceWorker.register("/sw.js");
      if (!navigator.serviceWorker.controller)
        await new Promise((done) =>
          navigator.serviceWorker.addEventListener("controllerchange", done, { once: true }),
        );
    });
    await page.goto("/ar");
    // The picture floats all the time and never counts as stable: scroll to the tile that holds it.
    const tile = page.locator("main .tile", { has: page.locator("img.cicon") }).first();
    const icon = tile.locator("img.cicon");
    await tile.scrollIntoViewIfNeeded();
    const shown = () => icon.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0);
    await expect.poll(shown).toBe(true);
    const src = await icon.getAttribute("src");
    await expect.poll(() => page.evaluate(async (s) => Boolean(await caches.match(s!)), src)).toBe(true);

    await context.setOffline(true);
    await page.goto("/ar");
    await expect(page.locator("main h1")).toBeVisible();
    await tile.scrollIntoViewIfNeeded();
    await expect.poll(shown).toBe(true);
    await page.goto("/ar/games");
    await expect(page.locator("main")).toContainText("غير محفوظة على جهازك");
    await page.goto("/fr/games");
    await expect(page.locator("main")).toContainText("Cette page n’est pas encore enregistrée");
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await context.setOffline(false);
  });

  test("only pages are saved: never who is signed in, their notes, or the visitor's place", async ({
    page,
  }) => {
    await page.goto("/ar");
    await page.evaluate(async () => {
      // Left behind by an earlier version of the service worker.
      const pages = await caches.open("kunuz-v2-pages");
      await pages.put("/qf-user/v1/notes", new Response("[]"));
      await navigator.serviceWorker.register("/sw.js");
      if (!navigator.serviceWorker.controller)
        await new Promise((done) =>
          navigator.serviceWorker.addEventListener("controllerchange", done, { once: true }),
        );
      for (const path of ["/geo", "/auth/quran/me", "/qf-user/v1/sync?page=1", "/ar/games"])
        await fetch(path).catch(() => undefined);
    });
    const saved = () =>
      page.evaluate(async () => {
        const out: string[] = [];
        for (const name of await caches.keys())
          for (const req of await (await caches.open(name)).keys()) out.push(new URL(req.url).pathname);
        return out;
      });
    await expect.poll(saved).toContain("/ar/games");
    expect((await saved()).filter((p) => /^\/(geo|auth|qf-user)/.test(p))).toEqual([]);
  });

  test("the list of pages to save covers every language of the site", async ({ request }) => {
    const { pages } = (await (await request.get("/offline-manifest.json")).json()) as {
      pages: Record<string, string[]>;
    };
    expect(Object.keys(pages)).toHaveLength(19);
    for (const [lang, list] of Object.entries(pages)) {
      expect(list).toContain(`/${lang}/quran/114`);
      expect(list.length).toBeGreaterThan(120);
    }
  });
});
