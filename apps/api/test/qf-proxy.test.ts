import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleQf, isQfRoute } from "../src/qf-proxy";
import { handOut, resetQfTokens, TokenCache, type Entry, type TokenAsk } from "../src/qf-tokens";

const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;
const call = (path: string, method = "GET") =>
  handleQf(new Request(`https://kunuzalmihrab.com${path}`, { method }), {}, ctx);

describe("Quran Foundation route", () => {
  it("only answers under /qf/", () => {
    expect(isQfRoute("/qf/chapters")).toBe(true);
    expect(isQfRoute("/qfx")).toBe(false);
  });
  it("refuses anything but reading", async () => {
    expect((await call("/qf/chapters", "POST")).status).toBe(405);
  });
  it("refuses endpoints the site does not use", async () => {
    expect((await call("/qf/users/me")).status).toBe(404);
    expect((await call("/qf/../oauth2/token")).status).toBe(404);
    expect((await call("/qf/qiraat/readers")).status).toBe(404);
    expect((await call("/qf/qiraat/junctures/1")).status).toBe(404);
  });

  it("asks for search words before calling the search service", async () => {
    expect((await call("/qf/search")).status).toBe(400);
    expect((await call("/qf/search?query=%3Cscript%3E")).status).toBe(400);
  });

  describe("reflections", () => {
    afterEach(() => vi.unstubAllGlobals());
    it("reads QuranReflect from its own gateway path with the post.read scope", async () => {
      const seen: { url: string; scope?: string | null }[] = [];
      vi.stubGlobal("caches", { default: { match: async () => undefined, put: async () => {} } });
      vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("/oauth2/token")) {
          seen.push({ url, scope: new URLSearchParams(String(init?.body)).get("scope") });
          return Response.json({ access_token: "t", expires_in: 3600 });
        }
        seen.push({ url });
        return Response.json({ data: [] });
      });
      const res = await handleQf(
        new Request(
          "https://kunuzalmihrab.com/qf/quran-reflect/v1/posts/feed?tab=popular&languages=1&limit=5" +
            "&filter[verifiedOnly]=true&filter[references][0][chapterId]=2&filter[references][0][from]=255",
        ),
        { QF_CLIENT_ID: "id", QF_CLIENT_SECRET: "secret" },
        ctx,
      );
      expect(res.status).toBe(200);
      expect(seen[0]?.scope).toBe("post.read");
      const api = new URL(seen[1]!.url);
      expect(api.origin + api.pathname).toBe("https://apis.quran.foundation/quran-reflect/v1/posts/feed");
      expect(api.searchParams.get("filter[references][0][chapterId]")).toBe("2");
    });
    it("has no public copy to fall back to", async () => {
      vi.stubGlobal("caches", { default: { match: async () => undefined, put: async () => {} } });
      expect((await call("/qf/quran-reflect/v1/posts/feed?tab=popular")).status).toBe(502);
    });
  });
});

describe("Quran Foundation tokens", () => {
  beforeEach(() => resetQfTokens());
  afterEach(() => vi.unstubAllGlobals());

  const kv = () => {
    const store = new Map<string, string>();
    return {
      get: async (k: string) => (store.has(k) ? JSON.parse(store.get(k)!) : null),
      put: async (k: string, v: string) => void store.set(k, v),
    } as unknown as KVNamespace;
  };
  const stub = (tokenStatus = 200) => {
    const asked: string[] = [];
    vi.stubGlobal("caches", { default: { match: async () => undefined, put: async () => {} } });
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      if (String(input).includes("/oauth2/token")) {
        asked.push(String(input));
        return tokenStatus === 200
          ? Response.json({ access_token: "t", expires_in: 3600 })
          : new Response("no", { status: tokenStatus });
      }
      return Response.json({ data: [] });
    });
    return asked;
  };
  const get = (env: object) => handleQf(new Request("https://kunuzalmihrab.com/qf/chapters"), env, ctx);
  const creds = { QF_CLIENT_ID: "id", QF_CLIENT_SECRET: "secret" };

  it("asks once for many requests at the same moment", async () => {
    const asked = stub();
    await Promise.all(Array.from({ length: 20 }, () => get(creds)));
    expect(asked).toHaveLength(1);
  });
  it("shares the token with a new copy of the Worker through KV", async () => {
    const asked = stub();
    const env = { ...creds, WATCH: kv() };
    await get(env);
    resetQfTokens();
    await get(env);
    expect(asked).toHaveLength(1);
  });
  it("does not repeat a failed request straight away, in any copy", async () => {
    const asked = stub(503);
    const env = { ...creds, WATCH: kv() };
    await get(env);
    await get(env);
    resetQfTokens();
    await get(env);
    expect(asked).toHaveLength(1);
  });

  /** The Durable Object, as src/notify-hub-do.ts runs it. */
  const holder = (env: object) => {
    const cache = new TokenCache();
    const saved = new Map<string, Entry>();
    const store = {
      get: async (service: string) => saved.get(service),
      put: async (service: string, e: Entry) => void saved.set(service, e),
    };
    return {
      idFromName: (name: string) => name,
      get: () => ({
        fetch: async (_url: string, init: RequestInit) =>
          Response.json(
            await handOut(env, cache, store, JSON.parse(String(init.body)) as TokenAsk, () => {}),
          ),
      }),
    } as unknown as DurableObjectNamespace;
  };

  it("asks once for the whole site through the holder", async () => {
    const asked = stub();
    const env = { ...creds, NOTIFY_HUB: holder(creds) };
    for (let copy = 0; copy < 5; copy++) {
      resetQfTokens();
      await Promise.all([get(env), get(env)]);
    }
    expect(asked).toHaveLength(1);
  });
  it("still works when the holder cannot be reached", async () => {
    const asked = stub();
    const broken = {
      idFromName: () => "x",
      get: () => ({
        fetch: async () => {
          throw new Error("down");
        },
      }),
    } as unknown as DurableObjectNamespace;
    const res = await get({ ...creds, NOTIFY_HUB: broken, WATCH: kv() });
    expect(res.headers.get("x-content-source")).toBe("qf");
    expect(asked).toHaveLength(1);
  });
  it("does not turn refused calls into a stream of token requests", async () => {
    const asked: string[] = [];
    vi.stubGlobal("caches", { default: { match: async () => undefined, put: async () => {} } });
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      if (String(input).includes("/oauth2/token")) {
        asked.push(String(input));
        return Response.json({ access_token: "t", expires_in: 3600 });
      }
      return String(input).includes("apis.quran.foundation")
        ? new Response("no", { status: 401 })
        : Response.json({ data: [] });
    });
    const env = { ...creds, NOTIFY_HUB: holder(creds) };
    for (let i = 0; i < 10; i++) await get(env);
    resetQfTokens();
    await get(env);
    expect(asked).toHaveLength(1);
  });
});

describe("the counts under the ayahs", () => {
  afterEach(() => vi.unstubAllGlobals());
  const creds = { QF_CLIENT_ID: "id", QF_CLIENT_SECRET: "secret" };
  const path = "/qf/ayah-counts?surah=2&from=1&to=30&lang=ar";
  /** The four services; those named in `down` do not answer. */
  const services = (down: string[] = []) => {
    const seen: string[] = [];
    resetQfTokens();
    vi.stubGlobal("caches", { default: { match: async () => undefined, put: async () => {} } });
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/oauth2/token")) return Response.json({ access_token: "t", expires_in: 3600 });
      seen.push(url);
      if (down.some((d) => url.includes(d))) return new Response("no", { status: 500 });
      if (url.includes("answers/")) return Response.json({ "2:1": { total: 4 } });
      if (url.includes("hadith_references/")) return Response.json({ "2:2": 1 });
      if (url.includes("qiraat/")) return Response.json({ "2:3": 2 });
      return Response.json({
        pages: 1,
        data: [
          {
            body: "long text",
            languageId: 1,
            author: { verified: true },
            references: [{ chapterId: 2, from: 5, to: 6 }],
          },
        ],
      });
    });
    return seen;
  };
  const get = () => handleQf(new Request(`https://kunuzalmihrab.com${path}`), creds, ctx);

  it("gives the four kinds in one answer, without the posts' text", async () => {
    const seen = services();
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("public, max-age=86400");
    expect(seen).toHaveLength(4);
    expect(await res.json()).toEqual({
      answers: { "2:1": { total: 4 } },
      hadith: { "2:2": 1 },
      qiraat: { "2:3": 2 },
      reflections: {
        pages: 1,
        data: [{ verified: true, languageId: 1, references: [{ chapterId: 2, from: 5, to: 6 }] }],
      },
    });
  });
  it("still gives the other kinds when one is down, and is not kept", async () => {
    services(["qiraat/"]);
    const res = await get();
    expect(res.status).toBe(502);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toMatchObject({ hadith: { "2:2": 1 }, qiraat: null });
  });
  it("refuses a range the services would refuse", async () => {
    const seen = services();
    for (const q of ["surah=2&from=1&to=31", "surah=115&from=1&to=2", "surah=2&from=5&to=4", "surah=2", ""])
      expect((await call(`/qf/ayah-counts?${q}`)).status).toBe(400);
    expect(seen).toHaveLength(0);
  });
});
