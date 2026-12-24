/** Sign-in with Quran ID (src/quran-id.ts), with Quran Foundation's servers faked. */
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanQuranIdSessions, handleQuranId, type QidEnv } from "../src/quran-id";

/** The few D1 calls the module makes, over node:sqlite with migration 0009. */
function d1(): D1Database & { raw: DatabaseSync } {
  const raw = new DatabaseSync(":memory:");
  raw.exec(
    readFileSync(
      new URL("../../../packages/database/migrations/0009_quran_id_sessions.sql", import.meta.url),
      "utf8",
    ),
  );
  const prepare = (sql: string) => {
    let args: unknown[] = [];
    const stmt = {
      bind: (...a: unknown[]) => ((args = a), stmt),
      first: async () => (raw.prepare(sql).get(...(args as never[])) as unknown) ?? null,
      run: async () => (raw.prepare(sql).run(...(args as never[])), { success: true }),
    };
    return stmt;
  };
  return { prepare, raw } as unknown as D1Database & { raw: DatabaseSync };
}

const SITE = "https://kunuzalmihrab.com";
let rsa: CryptoKeyPair;
let jwk: JsonWebKey;
const b64url = (b: Uint8Array | string) =>
  Buffer.from(b).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function idToken(claims: Record<string, unknown>) {
  const h = b64url(JSON.stringify({ alg: "RS256", kid: "k1" }));
  const p = b64url(JSON.stringify(claims));
  const sig = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    rsa.privateKey,
    new TextEncoder().encode(`${h}.${p}`),
  );
  return `${h}.${p}.${b64url(new Uint8Array(sig))}`;
}

beforeAll(async () => {
  rsa = (await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;
  jwk = { ...((await crypto.subtle.exportKey("jwk", rsa.publicKey)) as JsonWebKey), kid: "k1" } as JsonWebKey;
});
afterEach(() => vi.unstubAllGlobals());

function env(on = true): QidEnv & { DB: ReturnType<typeof d1> } {
  return { DB: d1(), QF_CLIENT_ID: "kunuz", QF_CLIENT_SECRET: "s3cret", QURAN_ID: on ? "on" : "" };
}

/** Fakes the token, JWKS, profile and user API; records the calls. */
function fakeQf(
  opts: {
    nonce?: () => string;
    userApi?: (r: Request) => Response;
    refreshOk?: boolean;
    refreshDown?: boolean;
  } = {},
) {
  const calls: { url: string; init?: RequestInit }[] = [];
  let tokenNo = 0;
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    calls.push({ url, ...(init ? { init } : {}) });
    if (url.endsWith("/.well-known/jwks.json")) return Response.json({ keys: [jwk] });
    if (url.endsWith("/oauth2/token")) {
      const form = new URLSearchParams(String(init?.body));
      if (form.get("grant_type") === "refresh_token" && opts.refreshOk === false)
        return Response.json({ error: "invalid_grant" }, { status: 400 });
      if (form.get("grant_type") === "refresh_token" && opts.refreshDown)
        return new Response("down", { status: 503 });
      tokenNo += 1;
      return Response.json({
        access_token: `access-${tokenNo}`,
        refresh_token: `refresh-${tokenNo}`,
        expires_in: 3600,
        ...(form.get("grant_type") === "authorization_code"
          ? {
              id_token: await idToken({
                iss: "https://oauth2.quran.foundation",
                aud: ["kunuz"],
                sub: "user-1",
                exp: Math.floor(Date.now() / 1000) + 600,
                nonce: opts.nonce?.() ?? "",
              }),
            }
          : {}),
      });
    }
    if (url.endsWith("/oauth2/revoke")) return new Response(null, { status: 200 });
    if (url.endsWith("/v1/users/profile")) return Response.json({ firstName: "Khaled", email: "x@y.z" });
    if (
      url.startsWith("https://apis.quran.foundation/auth/") ||
      url.startsWith("https://apis.quran.foundation/quran-reflect/")
    ) {
      const r = new Request(url, init);
      return opts.userApi ? opts.userApi(r) : Response.json({ success: true, data: [] });
    }
    return new Response("unexpected", { status: 599 });
  });
  return calls;
}

const call = (e: QidEnv, path: string, init: RequestInit = {}) =>
  handleQuranId(new Request(SITE + path, init), e);
const setCookies = (r: Response) => r.headers.getSetCookie?.() ?? [r.headers.get("set-cookie") ?? ""];
const cookieValue = (r: Response, name: string) =>
  setCookies(r)
    .map((c) => c.split(";")[0]!)
    .find((c) => c.startsWith(`${name}=`))
    ?.slice(name.length + 1) ?? "";

/** Runs a whole sign-in; returns the session cookie. */
async function signIn(e: QidEnv & { DB: ReturnType<typeof d1> }) {
  let nonce = "";
  fakeQf({ nonce: () => nonce });
  const start = await call(e, "/auth/quran/login?next=/ar/quran/2");
  const auth = new URL(start.headers.get("location")!);
  nonce = auth.searchParams.get("nonce")!;
  const login = cookieValue(start, "qid_login");
  const back = await call(e, `/auth/quran/callback?code=abc&state=${auth.searchParams.get("state")}`, {
    headers: { cookie: `qid_login=${login}` },
  });
  return { back, qid: cookieValue(back, "qid"), auth };
}

describe("Quran ID sign-in", () => {
  it("stays off until QURAN_ID is on", async () => {
    const e = env(false);
    expect(await (await call(e, "/auth/quran/me")).json()).toEqual({ enabled: false, signedIn: false });
    expect((await call(e, "/auth/quran/login")).status).toBe(404);
    expect((await call(e, "/qf-user/v1/bookmarks", { headers: { "x-kunuz-qid": "1" } })).status).toBe(404);
  });

  it("sends the visitor to Quran Foundation with PKCE, state and nonce", async () => {
    const e = env();
    const res = await call(e, "/auth/quran/login?next=/ar/khatma");
    expect(res.status).toBe(302);
    const to = new URL(res.headers.get("location")!);
    expect(to.origin + to.pathname).toBe("https://oauth2.quran.com/oauth2/auth");
    expect(to.searchParams.get("redirect_uri")).toBe(`${SITE}/auth/quran/callback`);
    expect(to.searchParams.get("code_challenge_method")).toBe("S256");
    expect(to.searchParams.get("scope")).toContain("bookmark");
    expect(to.searchParams.get("state")!.length).toBeGreaterThan(30);
    expect(setCookies(res).join()).toMatch(/qid_login=.+HttpOnly; Secure; SameSite=Lax/);
  });

  it("signs in: verifies the id token, keeps tokens encrypted, sets an HttpOnly cookie", async () => {
    const e = env();
    const { back, qid, auth } = await signIn(e);
    expect(back.status).toBe(302);
    expect(back.headers.get("location")).toBe("/ar/quran/2?qid=in");
    expect(qid.length).toBeGreaterThan(30);
    expect(setCookies(back).join()).toMatch(
      /qid=[^;]+; Path=\/; Max-Age=5184000; HttpOnly; Secure; SameSite=Lax/,
    );
    const row = e.DB.raw.prepare("SELECT * FROM qid_sessions").get() as Record<string, string>;
    expect(row.sub).toBe("user-1");
    expect(row.name).toBe("Khaled");
    expect(row.id).not.toBe(qid); // stored by hash
    expect(row.tokens).not.toContain("access-"); // encrypted
    expect(JSON.stringify(row)).not.toContain("x@y.z"); // no email kept
    expect(auth.searchParams.get("client_id")).toBe("kunuz");
    const me = (await (await call(e, "/auth/quran/me", { headers: { cookie: `qid=${qid}` } })).json()) as {
      scopes: string[];
    };
    expect(me).toMatchObject({ enabled: true, signedIn: true, name: "Khaled" });
    expect(me.scopes).toEqual(expect.arrayContaining(["note", "post", "comment", "user"]));
    const asked = (auth.searchParams.get("scope") ?? "").split(" ");
    expect(asked).toEqual(expect.arrayContaining(["note", "collection", "preference", "app_state", "room"]));
  });

  it("rejects a callback whose state does not match", async () => {
    const e = env();
    fakeQf();
    const start = await call(e, "/auth/quran/login");
    const res = await call(e, "/auth/quran/callback?code=abc&state=forged", {
      headers: { cookie: `qid_login=${cookieValue(start, "qid_login")}` },
    });
    expect(res.headers.get("location")).toBe("/ar?qid=failed");
    expect(e.DB.raw.prepare("SELECT count(*) n FROM qid_sessions").get()).toEqual({ n: 0 });
  });

  it("rejects an id token with the wrong nonce", async () => {
    const e = env();
    fakeQf({ nonce: () => "someone-else" });
    const start = await call(e, "/auth/quran/login");
    const state = new URL(start.headers.get("location")!).searchParams.get("state");
    const res = await call(e, `/auth/quran/callback?code=abc&state=${state}`, {
      headers: { cookie: `qid_login=${cookieValue(start, "qid_login")}` },
    });
    expect(res.headers.get("location")).toBe("/ar?qid=failed");
  });

  it("a cancelled sign-in returns quietly, still signed out", async () => {
    const e = env();
    fakeQf();
    const start = await call(e, "/auth/quran/login?next=/en/bookmarks");
    const res = await call(e, "/auth/quran/callback?error=access_denied", {
      headers: { cookie: `qid_login=${cookieValue(start, "qid_login")}` },
    });
    expect(res.headers.get("location")).toBe("/en/bookmarks");
  });

  it("never redirects to another site after sign-in", async () => {
    const e = env();
    fakeQf();
    for (const next of ["//evil.example", "https://evil.example", "/\\evil.example", "/\t/evil.example"]) {
      const start = await call(e, `/auth/quran/login?next=${encodeURIComponent(next)}`);
      const res = await call(e, "/auth/quran/callback?error=access_denied", {
        headers: { cookie: `qid_login=${cookieValue(start, "qid_login")}` },
      });
      expect(res.headers.get("location")).toBe("/ar");
    }
  });
});

describe("the signed-in user's API", () => {
  it("needs a session, the site's header and an allowed path", async () => {
    const e = env();
    const { qid } = await signIn(e);
    expect((await call(e, "/qf-user/v1/bookmarks", { headers: { "x-kunuz-qid": "1" } })).status).toBe(401);
    expect((await call(e, "/qf-user/v1/bookmarks", { headers: { cookie: `qid=${qid}` } })).status).toBe(403);
    expect(
      (await call(e, "/qf-user/v1/users/profile", { headers: { cookie: `qid=${qid}`, "x-kunuz-qid": "1" } }))
        .status,
    ).toBe(404);
    const cross = await call(e, "/qf-user/v1/bookmarks", {
      method: "POST",
      body: "{}",
      headers: { cookie: `qid=${qid}`, "x-kunuz-qid": "1", origin: "https://evil.example" },
    });
    expect(cross.status).toBe(403);
  });

  it("forwards with the user's token and the client id, never exposing the token", async () => {
    const e = env();
    const { qid } = await signIn(e);
    const calls = fakeQf({
      userApi: (r) =>
        Response.json(
          { ok: r.headers.get("x-auth-token") },
          { headers: { "x-mutation-at": "1731636600000" } },
        ),
    });
    const res = await call(e, "/qf-user/v1/sync?mutationsSince=0", {
      headers: { cookie: `qid=${qid}`, "x-kunuz-qid": "1", "x-timezone": "Asia/Ho_Chi_Minh" },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("x-mutation-at")).toBe("1731636600000");
    const sent = calls.find((c) => c.url.includes("/v1/sync"))!;
    expect(sent.url).toBe("https://apis.quran.foundation/auth/v1/sync?mutationsSince=0");
    const h = sent.init!.headers as Record<string, string>;
    expect(h["x-auth-token"]).toBe("access-1");
    expect(h["x-client-id"]).toBe("kunuz");
    expect(h["x-timezone"]).toBe("Asia/Ho_Chi_Minh");
  });

  it("sends QuranReflect calls to the QuranReflect gateway, and only the allowed ones", async () => {
    const e = env();
    const { qid } = await signIn(e);
    const calls = fakeQf();
    const h = { cookie: `qid=${qid}`, "x-kunuz-qid": "1", "content-type": "application/json", origin: SITE };
    const res = await call(e, "/qf-user/qr/v1/posts/39247/toggle-like", {
      method: "POST",
      headers: h,
      body: "{}",
    });
    expect(res.status).toBe(200);
    expect(calls.at(-1)!.url).toBe("https://apis.quran.foundation/quran-reflect/v1/posts/39247/toggle-like");
    const note = await call(e, "/qf-user/v1/notes/by-verse/2:255", { headers: h });
    expect(note.status).toBe(200);
    expect(calls.at(-1)!.url).toBe("https://apis.quran.foundation/auth/v1/notes/by-verse/2:255");
    expect((await call(e, "/qf-user/qr/v1/posts/1", { method: "DELETE", headers: h })).status).toBe(404);
    expect((await call(e, "/qf-user/qr/v1/rooms/1/members/x", { method: "DELETE", headers: h })).status).toBe(
      404,
    );
  });

  it("refreshes an expired access token", async () => {
    const e = env();
    const { qid } = await signIn(e);
    e.DB.raw.prepare("UPDATE qid_sessions SET access_expires = 0").run();
    const calls = fakeQf({ userApi: (r) => Response.json({ token: r.headers.get("x-auth-token") }) });
    const res = await call(e, "/qf-user/v1/streaks/current-streak-days?type=QURAN", {
      headers: { cookie: `qid=${qid}`, "x-kunuz-qid": "1" },
    });
    expect(await res.json()).toEqual({ token: "access-1" });
    expect(calls.some((c) => c.url.endsWith("/oauth2/token"))).toBe(true);
  });

  it("signs out when the refresh token no longer works", async () => {
    const e = env();
    const { qid } = await signIn(e);
    e.DB.raw.prepare("UPDATE qid_sessions SET access_expires = 0").run();
    fakeQf({ refreshOk: false });
    const res = await call(e, "/qf-user/v1/bookmarks?mushafId=1", {
      headers: { cookie: `qid=${qid}`, "x-kunuz-qid": "1" },
    });
    expect(res.status).toBe(401);
    expect(e.DB.raw.prepare("SELECT count(*) n FROM qid_sessions").get()).toEqual({ n: 0 });
  });

  it("keeps the visitor signed in while Quran Foundation is down, without retrying at once", async () => {
    const e = env();
    const { qid } = await signIn(e);
    e.DB.raw.prepare("UPDATE qid_sessions SET access_expires = 0").run();
    const calls = fakeQf({ refreshDown: true });
    const headers = { cookie: `qid=${qid}`, "x-kunuz-qid": "1" };
    expect((await call(e, "/qf-user/v1/bookmarks?mushafId=1", { headers })).status).toBe(503);
    expect((await call(e, "/qf-user/v1/bookmarks?mushafId=1", { headers })).status).toBe(503);
    expect(calls.filter((c) => c.url.endsWith("/oauth2/token"))).toHaveLength(1);
    expect(e.DB.raw.prepare("SELECT count(*) n FROM qid_sessions").get()).toEqual({ n: 1 });
  });

  it("refreshes once for requests made at the same moment", async () => {
    const e = env();
    const { qid } = await signIn(e);
    e.DB.raw.prepare("UPDATE qid_sessions SET access_expires = 0").run();
    const calls = fakeQf();
    const headers = { cookie: `qid=${qid}`, "x-kunuz-qid": "1" };
    const all = await Promise.all(
      Array.from({ length: 5 }, () => call(e, "/qf-user/v1/bookmarks?mushafId=1", { headers })),
    );
    expect(all.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
    expect(calls.filter((c) => c.url.endsWith("/oauth2/token"))).toHaveLength(1);
  });

  it("signs out a deleted Quran ID account", async () => {
    const e = env();
    const { qid } = await signIn(e);
    fakeQf({
      userApi: () => new Response("{}", { status: 401, headers: { "x-qf-error-code": "user_deleted" } }),
    });
    const res = await call(e, "/qf-user/v1/bookmarks?mushafId=1", {
      headers: { cookie: `qid=${qid}`, "x-kunuz-qid": "1" },
    });
    expect(res.status).toBe(401);
    expect(e.DB.raw.prepare("SELECT count(*) n FROM qid_sessions").get()).toEqual({ n: 0 });
  });

  it("logout revokes the refresh token and forgets the session", async () => {
    const e = env();
    const { qid } = await signIn(e);
    const calls = fakeQf();
    const res = await call(e, "/auth/quran/logout", {
      method: "POST",
      headers: { cookie: `qid=${qid}`, origin: SITE },
    });
    expect(res.status).toBe(200);
    expect(setCookies(res).join()).toContain("qid=; Path=/; Max-Age=0");
    expect(
      calls.some((c) => c.url.endsWith("/oauth2/revoke") && String(c.init?.body).includes("refresh-1")),
    ).toBe(true);
    expect(e.DB.raw.prepare("SELECT count(*) n FROM qid_sessions").get()).toEqual({ n: 0 });
  });

  it("forgets sessions unused for 60 days", async () => {
    const e = env();
    await signIn(e);
    await cleanQuranIdSessions(e, new Date(Date.now() + 61 * 86400_000));
    expect(e.DB.raw.prepare("SELECT count(*) n FROM qid_sessions").get()).toEqual({ n: 0 });
  });
});
