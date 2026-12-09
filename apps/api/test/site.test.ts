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

  it("never lets a missing page be cached", async () => {
    const res = await get("https://kunuzalmihrab.com/nope");
    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("serves pages from the static build", async () => {
    expect(await (await get("https://kunuzalmihrab.com/ar/quran/1")).text()).toBe("asset /ar/quran/1");
    expect(await (await get("https://kunuzalmihrab.com/v1x")).text()).toBe("asset /v1x");
  });
});
