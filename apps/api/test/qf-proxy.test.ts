import { afterEach, describe, expect, it, vi } from "vitest";
import { handleQf, isQfRoute } from "../src/qf-proxy";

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
