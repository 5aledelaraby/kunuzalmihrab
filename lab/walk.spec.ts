import { writeFileSync } from "node:fs";
import { test } from "@playwright/test";
const OUT = process.env.OUT!;
const PAGES = `/ar
/ar/quran
/ar/quran/2
/ar/quran/112
/ar/quran/2/255
/ar/quran/page/50
/ar/quran/juz
/ar/quran/juz/30
/ar/quran/hizb/10
/ar/quran/fahras
/ar/quran/sajdah
/ar/reciters
/ar/reciters/5
/ar/radio
/ar/hifz
/ar/tajweed
/ar/tajweed/check
/ar/tajweed/practice
/ar/hadith
/ar/hadith/bukhari
/ar/hadith/bukhari/1
/ar/adhkar
/ar/duas
/ar/prayer
/ar/prayer/ramadan
/ar/qibla
/ar/hijri
/ar/khatma
/ar/asmaa
/ar/stories
/ar/topics
/ar/guides
/ar/books
/ar/books/authors
/ar/books/search
/ar/books/subject/hadith
/ar/books/riyad-salihin
/ar/encyclopedia
/ar/encyclopedia/tafsir
/ar/explore
/ar/search
/ar/search?q=الصبر
/ar/library
/ar/bookmarks
/ar/media
/ar/games
/ar/games/which-surah
/ar/games/ayah-count
/ar/games/complete-ayah
/ar/sources
/ar/contact
/ar/install
/en
/en/quran/2
/en/hifz
/fr/quran
/ur/prayer`.split("\n");
for (const path of PAGES)
  test(`walk ${path}`, async ({ page }, info) => {
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
    const res = await page.goto(path, { waitUntil: "load" });
    await page.waitForTimeout(1500);
    const name = `${info.project.name}-${path.replace(/[^\w]+/g, "_").replace(/^_/, "")}${path.includes("?") ? "_q" : ""}`;
    const data = await page.evaluate(() => {
      const vis = (el: Element) => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && (el as HTMLElement).checkVisibility?.() !== false;
      };
      const main = document.querySelector("main")!;
      const small = [...main.querySelectorAll("a,button,select,summary,input")].filter((el) => {
        if (!vis(el)) return false;
        const r = el.getBoundingClientRect();
        const inline = el.tagName === "A" && getComputedStyle(el).display === "inline";
        return !inline && (r.height < 36 || r.width < 36) && !(el as HTMLInputElement).matches("input[type=checkbox],input[type=radio],input[type=range]");
      });
      const key = (el: Element) => `${el.tagName.toLowerCase()}.${String((el as HTMLElement).className).split(" ").slice(0, 2).join(".")}`;
      const groups: Record<string, [number, string]> = {};
      for (const el of small) {
        const r = el.getBoundingClientRect();
        const k = key(el);
        groups[k] = [(groups[k]?.[0] ?? 0) + 1, `${Math.round(r.width)}x${Math.round(r.height)} «${(el.textContent ?? "").trim().slice(0, 20)}»`];
      }
      return {
        screens: +(document.documentElement.scrollHeight / innerHeight).toFixed(1),
        over: document.documentElement.scrollWidth - innerWidth,
        h1Top: Math.round(document.querySelector("h1")?.getBoundingClientRect().top ?? -1),
        selects: [...document.querySelectorAll("select")].map((s) => `${s.name || Object.keys(s.dataset).join()}:${s.options.length}${vis(s) ? "" : " hidden"} fs${getComputedStyle(s).fontSize}`),
        inputs: [...document.querySelectorAll("input")].filter(vis).filter((i) => parseFloat(getComputedStyle(i).fontSize) < 16).length,
        small: groups,
        lists: [...main.querySelectorAll("ul,ol,.grid,nav,details,tbody")].filter(vis).filter((u) => u.children.length >= 25).map((u) => `${key(u)}:${u.children.length}`),
        links: main.querySelectorAll("a").length,
      };
    });
    writeFileSync(`${OUT}/${name}.json`, JSON.stringify({ path, status: res?.status(), errors, ...data }, null, 1));
    const vp = page.viewportSize()!;
    const max = info.project.name === "laptop" ? 2600 : 4200;
    const full = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.screenshot({ path: `${OUT}/${name}.jpg`, type: "jpeg", quality: 60, fullPage: true, clip: { x: 0, y: 0, width: vp.width, height: Math.min(full, max) } });
  });
