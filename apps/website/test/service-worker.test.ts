/** public/sw.js: which copy of a page a visitor on a slow connection gets. */
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const source = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
const SITE = "https://site.test";
const html = (word: string) => `<link rel="stylesheet" href="/_astro/${word}.css"><p>${word}</p>`;

/** The page the service worker answers /ar with, when the server answers after `ms` (null = no internet). */
async function open(ms: number | null, saved: Record<string, string>, status = 200): Promise<string> {
  const listeners: Record<string, (e: unknown) => void> = {};
  const self = {
    location: new URL(SITE),
    addEventListener: (name: string, run: (e: unknown) => void) => (listeners[name] = run),
  };
  const pathOf = (r: Request | string) => (typeof r === "string" ? r : new URL(r.url).pathname);
  const caches = {
    match: (r: Request | string) =>
      Promise.resolve(pathOf(r) in saved ? new Response(saved[pathOf(r)]) : undefined),
    open: () => Promise.resolve({ put: () => Promise.resolve() }),
  };
  const fetch = () =>
    ms === null
      ? Promise.reject(new TypeError("no internet"))
      : new Promise((done) => setTimeout(() => done(new Response(html("new"), { status })), ms));
  new Function("self", "caches", "fetch", source)(self, caches, fetch);
  let answer: Promise<Response> | undefined;
  listeners.fetch?.({
    request: new Request(`${SITE}/ar`),
    respondWith: (r: Promise<Response>) => (answer = r),
    waitUntil: () => undefined,
  });
  await vi.advanceTimersByTimeAsync(60_000);
  return (await answer!).text();
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const whole = { "/ar": html("old"), "/_astro/old.css": "p{}" };
const bare = { "/ar": html("old") };

it("a quick answer is shown, whatever is saved", async () => {
  expect(await open(500, whole)).toBe(html("new"));
});
it("a slow connection shows the saved page", async () => {
  expect(await open(5000, whole)).toBe(html("old"));
});
it("a saved page whose styles are gone waits for the new one", async () => {
  expect(await open(5000, bare)).toBe(html("new"));
});
it("without internet, or with the site down, the saved page is shown in any case", async () => {
  expect(await open(null, bare)).toBe(html("old"));
  expect(await open(5000, bare, 503)).toBe(html("old"));
});

it("a built file the browser remembers as missing is asked for again, and saved", async () => {
  const listeners: Record<string, (e: unknown) => void> = {};
  const self = {
    location: new URL(SITE),
    addEventListener: (name: string, run: (e: unknown) => void) => (listeners[name] = run),
  };
  const put = vi.fn(() => Promise.resolve());
  const caches = { match: () => Promise.resolve(undefined), open: () => Promise.resolve({ put }) };
  const fetch = vi.fn((_: unknown, how?: RequestInit) =>
    Promise.resolve(how?.cache === "reload" ? new Response("p{}") : new Response("", { status: 404 })),
  );
  new Function("self", "caches", "fetch", source)(self, caches, fetch);
  const ask = async (path: string) => {
    let answer: Promise<Response> | undefined;
    listeners.fetch?.({
      request: new Request(SITE + path),
      respondWith: (r: Promise<Response>) => (answer = r),
      waitUntil: () => undefined,
    });
    return await answer!;
  };
  expect(await (await ask("/_astro/Base.new.css")).text()).toBe("p{}");
  await vi.advanceTimersByTimeAsync(0);
  expect(put).toHaveBeenCalledTimes(1);
  expect((await ask("/brand/none.png")).status).toBe(404);
});
