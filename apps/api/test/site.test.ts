/** The site Worker (src/site.ts): canonical host, default locale, and the /v1 split. */
import { describe, expect, it } from "vitest";
import site from "../src/site";

const assets = {
  fetch: async (r: Request) =>
    new URL(r.url).pathname === "/nope"
      ? new Response("missing", { status: 404, headers: { "cache-control": "public, max-age=3600" } })
      : new Response(`asset ${new URL(r.url).pathname}`),
};
const env = { ASSETS: assets } as unknown as Parameters<typeof site.fetch>[1];
const ctx = {} as ExecutionContext;
const get = (url: string) => site.fetch(new Request(url), env, ctx);

describe("site worker", () => {
  it("redirects www to the canonical host, keeping path and query", async () => {
    const res = await get("https://www.kunuzalmihrab.com/en/quran/2?x=1");
    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toBe("https://kunuzalmihrab.com/en/quran/2?x=1");
  });

  it("redirects the bare root to the Arabic home", async () => {
    const res = await get("https://kunuzalmihrab.com/");
    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toBe("https://kunuzalmihrab.com/ar");
  });

  it("leads the address of a book that was taken out to its subject", async () => {
    const res = await get("https://kunuzalmihrab.com/ar/books/hujjat-allah-baligha");
    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toBe("https://kunuzalmihrab.com/ar/books/subject/usul");
    expect((await get("https://kunuzalmihrab.com/ar/books/riyad-salihin")).status).toBe(200);
  });

  it("never lets a missing page be cached", async () => {
    const res = await get("https://kunuzalmihrab.com/nope");
    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("serves the Android app's asset links", async () => {
    const res = await get("https://kunuzalmihrab.com/.well-known/assetlinks.json");
    const body = (await res.json()) as {
      target: { package_name: string; sha256_cert_fingerprints: string[] };
    }[];
    expect(body[0]!.target.package_name).toBe("com.kunuzalmihrab.app");
    expect(body[0]!.target.sha256_cert_fingerprints[0]).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
  });

  it("serves pages from the static build", async () => {
    expect(await (await get("https://kunuzalmihrab.com/ar/quran/1")).text()).toBe("asset /ar/quran/1");
    expect(await (await get("https://kunuzalmihrab.com/v1x")).text()).toBe("asset /v1x");
  });
});

describe("pages made only in Arabic and English", () => {
  it("sends other languages to the English page", async () => {
    const env = { ASSETS: { fetch: async () => new Response("asset") } } as never;
    const ctx = { waitUntil: () => undefined } as never;
    const res = await site.fetch(new Request("https://kunuzalmihrab.com/fr/quran/page/5"), env, ctx);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("https://kunuzalmihrab.com/en/quran/page/5");
    const hizb = await site.fetch(new Request("https://kunuzalmihrab.com/ur/quran/hizb/3"), env, ctx);
    expect(hizb.headers.get("location")).toBe("https://kunuzalmihrab.com/en/quran/hizb/3");
    // The juz pages are in every language.
    const juz = await site.fetch(new Request("https://kunuzalmihrab.com/ur/quran/juz/30"), env, ctx);
    expect(juz.status).toBe(200);
    // Tajweed lessons, hadith books and stories.
    for (const path of [
      "tajweed",
      "tajweed/madd",
      "tajweed/matn/tuhfa",
      "hadith/bukhari/2",
      "stories",
      "stories/yusuf",
      "duas/yunus",
    ]) {
      const r = await site.fetch(new Request(`https://kunuzalmihrab.com/tr/${path}`), env, ctx);
      expect(r.headers.get("location")).toBe(`https://kunuzalmihrab.com/en/${path}`);
    }
    // The memorization articles and guides exist in every language of the site.
    for (const lang of [
      "fr",
      "id",
      "ur",
      "tr",
      "bn",
      "ms",
      "es",
      "ru",
      "fa",
      "pt",
      "it",
      "nl",
      "sq",
      "th",
      "sw",
      "vi",
      "zh",
    ]) {
      for (const path of ["hifz/guide", "guides/khatma-planner"]) {
        const own = await site.fetch(new Request(`https://kunuzalmihrab.com/${lang}/${path}`), env, ctx);
        expect(own.status).toBe(200);
      }
    }
    const page = await site.fetch(new Request("https://kunuzalmihrab.com/fr/hifz"), env, ctx);
    expect(page.status).toBe(200);
  });
});
