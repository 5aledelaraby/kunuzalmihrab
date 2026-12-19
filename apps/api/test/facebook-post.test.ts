import { describe, expect, it } from "vitest";
import { dueSlot, pick, postToFacebook, type SocialPost } from "../src/facebook-post";

const store = () => {
  const m = new Map<string, string>();
  return {
    m,
    get: async (k: string) => m.get(k) ?? null,
    put: async (k: string, v: string) => void m.set(k, v),
  };
};
const posts: SocialPost[] = [
  { id: "a01", kind: "ayah", image: "/social/a01.jpg", caption: "ayah 1" },
  { id: "a02", kind: "ayah", image: "/social/a02.jpg", caption: "ayah 2" },
  { id: "d01", kind: "dua", image: "/social/d01.jpg", caption: "dua" },
  { id: "h01", kind: "hadith", image: "/social/h01.jpg", caption: "hadith" },
  { id: "z01", kind: "dhikr", image: "/social/z01.jpg", caption: "dhikr" },
];

describe("Facebook page posts", () => {
  it("has three slots a day, each open for three hours", () => {
    expect(dueSlot(new Date("2026-03-01T04:17:00Z"))).toBe(0);
    expect(dueSlot(new Date("2026-03-01T06:17:00Z"))).toBe(0);
    expect(dueSlot(new Date("2026-03-01T07:17:00Z"))).toBeNull();
    expect(dueSlot(new Date("2026-03-01T10:17:00Z"))).toBe(1);
    expect(dueSlot(new Date("2026-03-01T16:17:00Z"))).toBe(2);
  });

  it("takes each slot's kind and moves a step a day", () => {
    const d1 = new Date("2026-03-01T04:17:00Z");
    const d2 = new Date("2026-03-02T04:17:00Z");
    expect(pick(posts, 0, d1)!.kind).toBe("ayah");
    expect(pick(posts, 0, d1)!.id).not.toBe(pick(posts, 0, d2)!.id);
    expect(["hadith", "dhikr"]).toContain(pick(posts, 1, d1)!.kind);
    expect(pick(posts, 2, d1)!.kind).toBe("dua");
  });

  it("posts the picture once per slot, only with a token", async () => {
    const s = store();
    const sent: { url: string; body: string }[] = [];
    const up = async (url: Request | string, init?: RequestInit) => {
      const u = String(url);
      if (u.endsWith("/social/posts.json")) return new Response(JSON.stringify(posts));
      sent.push({ url: u, body: String(init?.body) });
      return new Response('{"id":"1"}');
    };
    const now = new Date("2026-03-01T10:17:00Z");
    expect(await postToFacebook({ WATCH: s }, now, up)).toBe("skipped");
    expect(await postToFacebook({ WATCH: s, FB_PAGE_TOKEN: "tok" }, now, up)).toBe("posted");
    expect(await postToFacebook({ WATCH: s, FB_PAGE_TOKEN: "tok" }, now, up)).toBe("skipped");
    expect(sent).toHaveLength(1);
    expect(sent[0]!.url).toBe("https://graph.facebook.com/v23.0/me/photos");
    const body = new URLSearchParams(sent[0]!.body);
    expect(body.get("url")).toMatch(/^https:\/\/kunuzalmihrab\.com\/social\/[hz]01\.jpg$/);
    expect(body.get("access_token")).toBe("tok");
  });

  it("reports Facebook's error and does not post the same picture again", async () => {
    const s = store();
    const up = async (url: Request | string) =>
      String(url).endsWith("posts.json")
        ? new Response(JSON.stringify(posts))
        : new Response('{"error":{"message":"Invalid token"}}', { status: 400 });
    const now = new Date("2026-03-01T16:17:00Z");
    await expect(postToFacebook({ WATCH: s, FB_PAGE_TOKEN: "x" }, now, up)).rejects.toThrow("Invalid token");
    expect(await postToFacebook({ WATCH: s, FB_PAGE_TOKEN: "x" }, now, up)).toBe("skipped");
  });
});

describe("Facebook intro post", () => {
  it("posts once ever, then refuses", async () => {
    const { postIntro } = await import("../src/facebook-post");
    const s = store();
    let calls = 0;
    const up = async () => {
      calls++;
      return new Response('{"id":"9"}');
    };
    expect((await postIntro({ WATCH: s }, up)).status).toBe(503);
    expect((await postIntro({ WATCH: s, FB_PAGE_TOKEN: "t" }, up)).status).toBe(200);
    expect((await postIntro({ WATCH: s, FB_PAGE_TOKEN: "t" }, up)).status).toBe(409);
    expect(calls).toBe(1);
  });
});
