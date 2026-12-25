/** The reminder before Fajr (src/push*.ts): the encryption, what is accepted, and the sending in small steps. */
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it, vi } from "vitest";
import { encrypt, fromB64url, newSiteKey, authorization, toB64url } from "../src/push-crypto";
import { allowedService, BATCH, MAX_SUBSCRIBERS, parseAsk, PushHub, type Ask } from "../src/push-hub";
import { handlePush } from "../src/push";

const MINUTE = 60_000;
const START = Date.UTC(2026, 11, 26, 20, 0, 0);
const at = (minutes: number) => START / MINUTE + minutes;
/** The browser of the example in RFC 8291. */
const P256DH = "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4";
const SIXTEEN = "BTBZMqHH6r4Tts7J_aSIgg";
const ask = (n: number | string, times: number[], more: Partial<Ask> = {}): Ask => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/${n}`,
  p256dh: P256DH,
  auth: SIXTEEN,
  lang: "ar",
  times,
  ...more,
});

function setup() {
  const db = new DatabaseSync(":memory:");
  const data = new Map<string, unknown>();
  const s = {
    now: START,
    alarm: null as number | null,
    calls: [] as { url: string; headers: Record<string, string>; size: number }[],
    told: [] as string[],
    answer: (_url: string): number => 201,
    rows: () => db.prepare("SELECT * FROM subs ORDER BY id").all() as { endpoint: string; next: number }[],
    fill: (n: number, next: number) => {
      const add = db.prepare(
        "INSERT INTO subs (endpoint, p256dh, auth, lang, times, next) VALUES (?, ?, ?, 'ar', ?, ?)",
      );
      for (let i = 0; i < n; i++)
        add.run(
          `https://fcm.googleapis.com/fcm/send/f${i}`,
          P256DH,
          SIXTEEN,
          JSON.stringify([next, next + 1440]),
          next,
        );
    },
    /** Lets the alarms ring until `until`, as the platform does. Returns when each reminder left. */
    ring: async (until: number, retry = 0) => {
      while (s.alarm !== null && s.alarm <= until * MINUTE) {
        s.now = Math.max(s.now, s.alarm);
        s.alarm = null;
        await s.hub().alarm(retry);
      }
    },
    hub: () =>
      new PushHub(
        {
          sql: <T>(q: string, ...v: (string | number | null)[]) => db.prepare(q).all(...v) as T[],
          get: async <T>(k: string) => data.get(k) as T | undefined,
          put: async (k, v) => void data.set(k, v),
          getAlarm: async () => s.alarm,
          setAlarm: async (t) => void (s.alarm = t),
        },
        {
          words: async () => ({ dir: "rtl", brand: "كنوز المحراب", welcome: "تم", title: "باقي ربع ساعة" }),
          call: async (url, init) => {
            s.calls.push({
              url,
              headers: init.headers as Record<string, string>,
              size: (init.body as Uint8Array).length,
            });
            const status = s.answer(url);
            if (status === 0) throw new Error("no answer");
            return new Response(null, { status });
          },
          tell: async (t) => s.told.push(t),
          now: () => s.now,
          pause: async () => {},
        },
      ),
  };
  return s;
}

describe("encryption", () => {
  it("gives the bytes of the example in RFC 8291", async () => {
    const raw = fromB64url(
      "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
    );
    const curve = { name: "ECDH", namedCurve: "P-256" };
    const jwk = {
      kty: "EC",
      crv: "P-256",
      x: toB64url(raw.slice(1, 33)),
      y: toB64url(raw.slice(33)),
      d: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
    };
    const keys = {
      publicKey: await crypto.subtle.importKey("raw", raw, curve, true, []),
      privateKey: await crypto.subtle.importKey("jwk", jwk, curve, false, ["deriveBits"]),
    } as CryptoKeyPair;
    const out = await encrypt("When I grow up, I want to be a watermelon", P256DH, SIXTEEN, {
      keys,
      salt: fromB64url("DGv6ra1nlYgDCS1FRnbzlw"),
    });
    expect(toB64url(out)).toBe(
      "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
    );
  });

  it("signs for the push service with the site's key", async () => {
    const key = await newSiteKey();
    const text = await authorization(
      key,
      "https://web.push.apple.com",
      "https://kunuzalmihrab.com",
      START,
      12,
    );
    const [, token, pub] = /^vapid t=(.+), k=(.+)$/.exec(text)!;
    const [head, claims, sig] = token!.split(".") as [string, string, string];
    expect(pub).toBe(key.pub);
    expect(JSON.parse(new TextDecoder().decode(fromB64url(claims)))).toEqual({
      aud: "https://web.push.apple.com",
      exp: START / 1000 + 12 * 3600,
      sub: "https://kunuzalmihrab.com",
    });
    const algorithm = { name: "ECDSA", namedCurve: "P-256" };
    const check = await crypto.subtle.importKey("raw", fromB64url(key.pub), algorithm, false, ["verify"]);
    const signed = new TextEncoder().encode(`${head}.${claims}`);
    expect(
      await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, check, fromB64url(sig), signed),
    ).toBe(true);
  });
});

describe("what a browser may ask", () => {
  const langs = new Set(["ar", "en"]);
  it("takes the push services of the browsers and nothing else", () => {
    for (const ok of [
      "https://fcm.googleapis.com/fcm/send/x",
      "https://web.push.apple.com/x",
      "https://updates.push.services.mozilla.com/wpush/v2/x",
      "https://wns2-par02p.notify.windows.com/w/?token=x",
    ])
      expect(allowedService(ok), ok).toBe(true);
    for (const no of [
      "http://fcm.googleapis.com/x",
      "https://fcm.googleapis.com.evil.test/x",
      "https://fcm.googleapis.com:8443/x",
      "https://evilpush.apple.com/x",
      "https://localhost/x",
      "nonsense",
    ])
      expect(allowedService(no), no).toBe(false);
  });
  it("refuses a body that is not one of ours", () => {
    const good = ask(1, [at(5), at(1445)]);
    expect(parseAsk(good, langs, START)).toEqual(good);
    expect(parseAsk({ ...good, times: [] }, langs, START)).not.toBeNull();
    for (const bad of [
      null,
      "x",
      { ...good, lang: "xx" },
      { ...good, p256dh: "AAAA" },
      { ...good, auth: "?" },
      { ...good, times: [at(5), at(5)] },
      { ...good, times: [at(5) + 0.5] },
      { ...good, times: [at(200 * 1440)] },
      { ...good, times: Array.from({ length: 61 }, (_, i) => at(i)) },
      { ...good, endpoint: "https://example.com/" },
    ])
      expect(parseAsk(bad, langs, START)).toBeNull();
  });
  it("is asked by the site's own pages only", async () => {
    const env = {
      NOTIFY_HUB: { idFromName: () => "id", get: () => ({ fetch: () => Response.json({ state: "on" }) }) },
    } as unknown as Parameters<typeof handlePush>[1];
    const post = (origin: string | null, body: unknown) =>
      handlePush(
        new Request("https://kunuzalmihrab.com/push/subscription", {
          method: "POST",
          headers: origin ? { origin } : {},
          body: JSON.stringify(body),
        }),
        env,
      ).then((r) => r.status);
    const good = ask(1, [Math.floor(Date.now() / MINUTE) + 5]);
    expect(await post("https://kunuzalmihrab.com", good)).toBe(200);
    expect(await post("https://example.com", good)).toBe(403);
    expect(await post(null, good)).toBe(403);
    expect(await post("https://kunuzalmihrab.com", {})).toBe(400);
  });
});

describe("the reminder", () => {
  it("greets once, then comes every day at its minute, and never at another", async () => {
    const s = setup();
    expect(await s.hub().save(ask(1, [at(30), at(1470), at(2911)]))).toBe("on");
    expect(s.calls).toHaveLength(1);
    expect(s.calls[0]!.headers.topic).toBe("hello");
    expect(s.alarm).toBe(at(30) * MINUTE);
    await s.ring(at(29));
    expect(s.calls).toHaveLength(1);
    await s.ring(at(31));
    expect(s.calls).toHaveLength(2);
    expect(s.calls[1]!.headers).toMatchObject({ topic: "fajr", urgency: "high", ttl: "900" });
    expect(s.alarm).toBe(at(1470) * MINUTE);
    await s.ring(at(3000));
    expect(s.calls).toHaveLength(4);
    // Its times ran out, and it has not been back: forgotten.
    expect(s.rows()).toHaveLength(0);
  });

  it("changes the times without greeting again, and forgets a browser that turns it off", async () => {
    const s = setup();
    await s.hub().save(ask(1, [at(30)]));
    await s.hub().save(ask(1, [at(50)], { lang: "en" }));
    expect(s.calls).toHaveLength(1);
    expect(s.rows()).toHaveLength(1);
    expect(s.alarm).toBe(at(50) * MINUTE);
    expect(await s.hub().save(ask(1, []))).toBe("off");
    expect(s.rows()).toHaveLength(0);
  });

  it("follows a browser whose address changed", async () => {
    const s = setup();
    await s.hub().save(ask("old", [at(30)]));
    await s.hub().save(ask("new", [at(30)], { was: ask("old", []).endpoint }));
    expect(s.rows().map((r) => r.endpoint)).toEqual([ask("new", []).endpoint]);
    expect(s.calls).toHaveLength(1);
  });

  it("keeps no address that the push service does not know", async () => {
    const s = setup();
    s.answer = () => 404;
    expect(await s.hub().save(ask(1, [at(30)]))).toBe("refused");
    expect(s.rows()).toHaveLength(0);
    s.answer = () => 201;
    await s.hub().save(ask(2, [at(30), at(1470)]));
    s.answer = () => 410;
    await s.ring(at(31));
    expect(s.rows()).toHaveLength(0);
  });

  it("tries again after a passing fault, and never more calls in one step than the free plan allows", async () => {
    const s = setup();
    const answers = [410, 503, 0, 410, 201]; // a new address may be unknown for some seconds
    s.answer = () => answers.shift() ?? 201;
    expect(await s.hub().save(ask(1, [at(30), at(1470)]))).toBe("on");
    expect(s.calls).toHaveLength(5);
    answers.push(429, 201);
    await s.ring(at(31));
    expect(s.calls).toHaveLength(7);
    expect(s.rows()[0]!.next).toBe(at(1470));
    const many = setup();
    await many.hub().wake();
    many.fill(BATCH, at(0));
    many.answer = () => 500;
    many.alarm = START;
    await many.hub().alarm(0);
    expect(many.calls.length).toBeLessThanOrEqual(50);
  });

  it("reaches many browsers that wait for one minute, each once, in steps the free plan allows", async () => {
    const s = setup();
    await s.hub().save(ask("first", [at(30), at(1470)]));
    s.fill(204, at(30));
    s.calls.length = 0;
    let most = 0;
    while (s.alarm !== null && s.alarm <= at(31) * MINUTE) {
      const before = s.calls.length;
      s.now = Math.max(s.now, s.alarm);
      s.alarm = null;
      await s.hub().alarm();
      most = Math.max(most, s.calls.length - before);
    }
    expect(most).toBe(BATCH);
    expect(s.calls).toHaveLength(205);
    expect(new Set(s.calls.map((c) => c.url)).size).toBe(205);
    expect(s.rows().every((r) => r.next === at(1470))).toBe(true);
  });

  it("goes on after a failure: a busy push service, no answer, a wake-up that died", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const s = setup();
    await s.hub().save(ask(1, [at(30), at(1470)]));
    s.fill(60, at(30));
    s.calls.length = 0;
    s.answer = (url) => (url.endsWith("f3") ? 0 : url.endsWith("f4") ? 503 : 201);
    s.now = at(30) * MINUTE;
    s.alarm = null;
    await s.hub().alarm(2); // the third try takes a smaller step
    const reached = () => new Set(s.calls.map((c) => c.url)).size;
    expect(reached()).toBe(BATCH / 4);
    await s.ring(at(31));
    expect(reached()).toBe(61);
    expect(s.calls).toHaveLength(61 + 4); // the two that failed were tried three times
    expect(s.rows()).toHaveLength(61);
    quiet.mockRestore();
  });

  it("leaves out a reminder whose time has passed, and is back the next day", async () => {
    const s = setup();
    await s.hub().save(ask(1, [at(30), at(1470)]));
    s.calls.length = 0;
    s.now = at(45) * MINUTE;
    s.alarm = null;
    await s.hub().wake(); // the site's hourly cron finds the alarm gone
    await s.ring(at(46));
    expect(s.calls).toHaveLength(0);
    expect(s.alarm).toBe(at(1470) * MINUTE);
  });

  it("stops taking new browsers at the limit, and tells the owner once", async () => {
    const s = setup();
    await s.hub().save(ask("first", [at(30)]));
    s.fill(MAX_SUBSCRIBERS - 1, at(5000));
    s.calls.length = 0;
    expect(await s.hub().save(ask("a", [at(30)]))).toBe("full");
    expect(await s.hub().save(ask("b", [at(30)]))).toBe("full");
    expect(await s.hub().save(ask("first", [at(40)]))).toBe("on");
    expect(s.told).toHaveLength(1);
    expect(s.calls).toHaveLength(0);
  });
});
