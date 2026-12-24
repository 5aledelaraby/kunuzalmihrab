/**
 * What the service worker (apps/website/public/sw.js) answers itself: the site's pages and files, and
 * nothing of the server's own answers. A signed-in visitor's notes once went into the saved pages.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

const SITE = "https://site.test";
const code = readFileSync(join(import.meta.dirname, "../../apps/website/public/sw.js"), "utf8");

type Handler = (event: unknown) => void;

/** Runs sw.js with small stand-ins for the browser, and returns what a request does. */
function worker(network: () => Promise<Response>) {
  const handlers = new Map<string, Handler>();
  const saved = new Map<string, Response>();
  const pathOf = (r: Request | string) => new URL(typeof r === "string" ? r : r.url, SITE).pathname;
  const cache = {
    match: async (r: Request | string) => saved.get(pathOf(r)),
    put: async (r: Request | string, res: Response) => void saved.set(pathOf(r), res),
    keys: async () => [...saved.keys()].map((p) => new Request(SITE + p)),
    delete: async (r: Request | string) => saved.delete(pathOf(r)),
    addAll: async () => undefined,
  };
  let asked = 0;
  runInNewContext(code, {
    self: {
      location: { origin: SITE },
      addEventListener: (type: string, run: Handler) => handlers.set(type, run),
      skipWaiting: () => undefined,
      clients: { claim: () => undefined },
      registration: {},
    },
    caches: { ...cache, open: async () => cache, keys: async () => [] },
    fetch: () => (asked++, network()),
    setTimeout,
    URL,
    Request,
    Response,
  });
  const send = async (type: string, event: object) => {
    const waits: Promise<unknown>[] = [];
    let answer: Promise<Response> | undefined;
    handlers.get(type)!({
      ...event,
      waitUntil: (p: Promise<unknown>) => waits.push(p),
      respondWith: (r: Promise<Response>) => (answer = r),
    });
    const res = await answer;
    await Promise.allSettled(waits);
    await new Promise((done) => setTimeout(done, 0));
    return res;
  };
  return {
    saved,
    asked: () => asked,
    activate: () => send("activate", {}),
    get: (path: string, more: { navigate?: boolean; preload?: Response } = {}) =>
      send("fetch", {
        request: {
          method: "GET",
          url: SITE + path,
          mode: more.navigate ? "navigate" : "cors",
          headers: new Headers(),
        },
        preloadResponse: Promise.resolve(more.preload),
      }),
  };
}
const ok = async () => new Response("fresh");
const offline = async () => Promise.reject(new TypeError("offline"));

describe("service worker", () => {
  it("leaves the server's own answers to the browser and saves none of them", async () => {
    const sw = worker(ok);
    for (const path of [
      "/geo",
      "/auth/quran/me",
      "/qf-user/v1/sync?page=2",
      "/qf-user/v1/notes/by-verse/2:255",
      "/v1/health",
      "/t",
    ])
      expect(await sw.get(path), path).toBeUndefined();
    expect([...sw.saved.keys()]).toEqual([]);
  });

  it("saves pages, and shows the saved one without internet", async () => {
    const sw = worker(ok);
    expect(await (await sw.get("/fr/quran/112", { navigate: true }))!.text()).toBe("fresh");
    expect([...sw.saved.keys()]).toEqual(["/fr/quran/112"]);
    const later = worker(offline);
    later.saved.set("/fr/quran/112", new Response("saved"));
    expect(await (await later.get("/fr/quran/112", { navigate: true }))!.text()).toBe("saved");
  });

  it("says a page is not saved in the page's language", async () => {
    const sw = worker(offline);
    expect(await (await sw.get("/ur/khatma", { navigate: true }))!.text()).toContain(
      '<html lang="ur" dir="rtl">',
    );
    expect(await (await sw.get("/vi/khatma", { navigate: true }))!.text()).toContain("Bạn đang ngoại tuyến");
    expect(await (await sw.get("/", { navigate: true }))!.text()).toContain('<html lang="ar" dir="rtl">');
  });

  it("uses the browser's own request when signing in, which counts only once", async () => {
    const sw = worker(ok);
    const res = await sw.get("/auth/quran/callback?code=x", {
      navigate: true,
      preload: new Response("signed in"),
    });
    expect(await res!.text()).toBe("signed in");
    expect(sw.asked()).toBe(0);
    expect([...sw.saved.keys()]).toEqual([]);
  });

  it("removes what an earlier version saved by mistake", async () => {
    const sw = worker(ok);
    for (const p of [
      "/qf-user/v1/notes",
      "/auth/quran/me",
      "/geo",
      "/ar/quran/2",
      "/data/catalog.json",
      "/icon-192.png",
    ])
      sw.saved.set(p, new Response(""));
    await sw.activate();
    expect([...sw.saved.keys()]).toEqual(["/ar/quran/2", "/data/catalog.json", "/icon-192.png"]);
  });
});
