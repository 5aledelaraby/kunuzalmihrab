/** Telegram visit notifications (src/notify.ts), with Telegram mocked. */
import { describe, expect, it, vi } from "vitest";
import { deviceOf, handleNotify, placeOf } from "../src/notify";

const catalog = {
  surahs: [{ n: 36, ar: "يس" }],
  recitations: [{ id: 123, reciterAr: "مشاري العفاسي", surahs: [36] }],
};
const env = {
  ASSETS: { fetch: async () => Response.json(catalog) },
  TELEGRAM_BOT_TOKEN: "TOKEN",
  TELEGRAM_CHAT_ID: "42",
};
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";

function send(body: unknown, opts: { origin?: string; ip?: string; env?: object } = {}) {
  const upstream = vi.fn(async (_input: Request | string, _init?: RequestInit) => new Response("{}"));
  const waits: Promise<unknown>[] = [];
  const req = new Request("https://kunuzalmihrab.com/t", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: {
      "user-agent": IPHONE,
      origin: opts.origin ?? "https://kunuzalmihrab.com",
      "cf-connecting-ip": opts.ip ?? `198.51.100.${Math.floor(Math.random() * 250)}`,
    },
  });
  Object.defineProperty(req, "cf", { value: { city: "Cairo", country: "EG", region: "Cairo" } });
  const res = handleNotify(
    req,
    (opts.env ?? env) as typeof env,
    { waitUntil: (p) => waits.push(p) },
    upstream,
  );
  return { res, upstream, waits };
}
const textOf = (upstream: { mock: { calls: unknown[][] } }) =>
  JSON.parse((upstream.mock.calls[0]?.[1] as RequestInit).body as string) as {
    text: string;
    chat_id: string;
  };

describe("visit notifications", () => {
  it("sends a visit with place, device, referrer host and page, never the IP", async () => {
    const { res, upstream, waits } = send(
      { e: "visit", p: "/ar/quran/36", r: "https://www.google.com/search?q=x" },
      { ip: "203.0.113.7" },
    );
    expect((await res).status).toBe(204);
    await Promise.all(waits);
    expect(upstream.mock.calls[0]?.[0]).toBe("https://api.telegram.org/botTOKEN/sendMessage");
    const msg = textOf(upstream);
    expect(msg.chat_id).toBe("42");
    expect(msg.text).toContain("Cairo");
    expect(msg.text).toContain("iPhone · iOS 18.0");
    expect(msg.text).toContain("google.com");
    expect(msg.text).toContain("سورة يس");
    expect(msg.text).toContain("🆕 زائر جديد");
    expect(msg.text).not.toContain("203.0.113.7");
    expect(msg.text).not.toContain("search?q");
  });

  it("names the referrer category, the path, the timezone and the installed app", async () => {
    const { res, upstream, waits } = send(
      {
        e: "visit",
        p: "/ar/quran/18",
        r: "https://l.facebook.com/l.php?u=x",
        sc: "390x844@3",
        lg: "ar",
        tz: "+07",
        app: 1,
      },
      { ip: "203.0.113.7" },
    );
    await res;
    await Promise.all(waits);
    const text = textOf(upstream).text as string;
    expect(text).toContain("فيسبوك");
    expect(text).toContain("🧭 المسار: /ar/quran/18");
    expect(text).toContain("توقيت +07");
    expect(text).toContain("🚪 فتح من: تطبيق مثبت");
    expect(text).not.toContain("l.php");
  });

  it("names search engines, AI assistants, social apps and campaigns", async () => {
    const cases: [string, string][] = [
      ["https://www.google.com/", "جوجل"],
      ["https://www.bing.com/search?q=x", "بينج"],
      ["https://duckduckgo.com/", "دك دك جو"],
      ["https://yandex.ru/", "ياندكس"],
      ["https://chatgpt.com/c/1", "مساعد AI — ChatGPT"],
      ["https://gemini.google.com/app", "مساعد AI — Gemini"],
      ["https://claude.ai/chat", "مساعد AI — Claude"],
      ["https://l.facebook.com/l.php?u=x", "فيسبوك"],
      ["https://www.reddit.com/r/x", "ريديت"],
      ["https://t.me/channel", "تيليجرام"],
      ["https://youtu.be/abc", "يوتيوب"],
      ["https://example.org/post", "موقع آخر"],
    ];
    for (const [referrer, label] of cases) {
      const { res, upstream, waits } = send({ e: "visit", p: "/ar", r: referrer });
      await res;
      await Promise.all(waits);
      expect(textOf(upstream).text, referrer).toContain(label);
    }
  });

  it("adds the campaign tags and says how the page was opened", async () => {
    const { res, upstream, waits } = send({
      e: "visit",
      p: "/ar/quran/18",
      r: "https://www.instagram.com/",
      u: "?utm_source=instagram&utm_medium=story&utm_campaign=ramadan",
    });
    await res;
    await Promise.all(waits);
    const text = textOf(upstream).text as string;
    expect(text).toContain("حملة — source: instagram · medium: story · campaign: ramadan");
    expect(text).toContain("🚪 فتح من: متصفح عادي");
  });

  it("marks returning visitors and adds screen and language", async () => {
    const { res, upstream, waits } = send({
      e: "visit",
      p: "/ar",
      r: "",
      n: 4,
      f: 9,
      sc: "390x844@3",
      lg: "ar-EG",
    });
    await res;
    await Promise.all(waits);
    const text = textOf(upstream).text;
    expect(text).toContain("الزيارة رقم ٤");
    expect(text).toContain("منذ ٩ يوم");
    expect(text).toContain("شاشة 390×844@3");
    expect(text).toContain("دخول مباشر");
  });

  it("summarises a visit's length and pages", async () => {
    const { res, upstream, waits } = send({
      e: "leave",
      d: 245,
      c: 3,
      pg: ["/ar/quran/36", "/ar/adhkar", "/bad path"],
    });
    await res;
    await Promise.all(waits);
    const text = textOf(upstream).text;
    expect(text).toContain("مدة الزيارة: ٤ د ٥ ث");
    expect(text).toContain("• سورة يس");
    expect(text).toContain("• الأذكار");
    expect(text).not.toContain("bad path");
  });

  it("names the surah and reciter from the catalogue for plays and downloads", async () => {
    const { res, upstream, waits } = send({ e: "play", s: 36, rid: 123 });
    await res;
    await Promise.all(waits);
    expect(textOf(upstream).text).toContain("سورة يس — مشاري العفاسي");
  });

  it("forwards contact-form messages as plain text with lengths capped", async () => {
    const { res, upstream, waits } = send({
      e: "message",
      n: "أحمد",
      c: "+20 100",
      m: `اقتراح\u202Eمفيد ${"x".repeat(1500)}`,
    });
    expect((await res).status).toBe(204);
    await Promise.all(waits);
    const text = textOf(upstream).text;
    expect(text).toContain("💬 رسالة من صفحة التواصل");
    expect(text).toContain("👤 أحمد");
    expect(text).toContain("اقتراحمفيد");
    expect(text.length).toBeLessThan(1300);
    const empty = send({ e: "message", m: "   " });
    await empty.res;
    expect(empty.upstream).not.toHaveBeenCalled();
  });

  it("answers the contact form only after Telegram took the message", async () => {
    const post = (ok: boolean) =>
      handleNotify(
        new Request("https://kunuzalmihrab.com/t?form", {
          method: "POST",
          body: JSON.stringify({ e: "message", m: "اقتراح" }),
          headers: { "user-agent": IPHONE, "cf-connecting-ip": "198.51.100.251" },
        }),
        env,
        { waitUntil: () => undefined },
        async () => new Response("{}", { status: ok ? 200 : 500 }),
      );
    expect((await post(true)).status).toBe(204);
    expect((await post(false)).status).toBe(502);
  });

  it("names the pages in every language of the site", async () => {
    const text = async (p: string) => {
      const { res, upstream, waits } = send({ e: "visit", p });
      await res;
      await Promise.all(waits);
      return textOf(upstream).text;
    };
    expect(await text("/ar/prayer")).toContain("فتح: مواقيت الصلاة\n");
    expect(await text("/fr/quran/36")).toContain("فتح: سورة يس (FR)");
    expect(await text("/ar/quran/36/9")).toContain("فتح: سورة يس، الآية ٩");
    expect(await text("/en/stories/nuh")).toContain("فتح: قصص القرآن: nuh (EN)");
    expect(await text("/ar/none")).toContain("فتح: /ar/none");
  });

  it("tells the contact form when messages cannot be delivered", async () => {
    const req = new Request("https://kunuzalmihrab.com/t?form", { method: "POST", body: "{}" });
    expect((await handleNotify(req, { ASSETS: env.ASSETS }, { waitUntil: () => undefined })).status).toBe(
      503,
    );
  });

  it("ignores bad input, other origins and missing configuration", async () => {
    for (const body of [
      { e: "visit", p: "<b>x</b>" },
      { e: "play", s: 999, rid: 123 },
      { e: "play", s: 36, rid: 1 },
      { e: "x" },
      "not json",
    ]) {
      const { res, upstream } = send(body);
      expect((await res).status).toBe(204);
      expect(upstream).not.toHaveBeenCalled();
    }
    expect((await send({ e: "visit", p: "/ar" }, { origin: "https://evil.example" }).res).status).toBe(403);
    const unconfigured = send({ e: "visit", p: "/ar" }, { env: { ASSETS: env.ASSETS } });
    expect((await unconfigured.res).status).toBe(204);
    expect(unconfigured.upstream).not.toHaveBeenCalled();
    expect((await send("x".repeat(5000)).res).status).toBe(413);
  });

  it("limits how often one client can trigger messages", async () => {
    let sent = 0;
    for (let i = 0; i < 25; i++) {
      const { res, upstream, waits } = send({ e: "visit", p: "/ar" }, { ip: "192.0.2.1" });
      await res;
      await Promise.all(waits);
      sent += upstream.mock.calls.length;
    }
    expect(sent).toBe(20);
  });

  it("sends nothing for crawlers and automated browsers", async () => {
    for (const ua of ["Googlebot/2.1", "Mozilla/5.0 HeadlessChrome/120", "facebookexternalhit/1.1", ""]) {
      const req = new Request("https://kunuzalmihrab.com/t", {
        method: "POST",
        body: JSON.stringify({ e: "visit", p: "/ar" }),
        headers: { "user-agent": ua },
      });
      const upstream = vi.fn(async (_i: Request | string, _init?: RequestInit) => new Response("{}"));
      expect((await handleNotify(req, env, { waitUntil: () => undefined }, upstream)).status).toBe(204);
      expect(upstream).not.toHaveBeenCalled();
    }
  });

  it("describes devices and places in Arabic", () => {
    expect(deviceOf(IPHONE)).toBe("📱 موبايل · iPhone · iOS 18.0 · Safari 18");
    expect(
      deviceOf(
        "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
      ),
    ).toBe("📱 موبايل · Android 14 · SM-S918B · Chrome 131");
    expect(placeOf({ city: "Hanoi", country: "VN" })).toMatch(/Hanoi، /);
    expect(placeOf({})).toBe("غير معروف");
  });
});
