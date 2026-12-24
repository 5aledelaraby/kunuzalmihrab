/**
 * Sign-in with Quran ID (the Quran Foundation account used by Quran.com), so a visitor's bookmarks,
 * reading place, khatma goal, streak and active days follow them between this site and Quran.com.
 *
 * Confidential OAuth2 client (Authorization Code + PKCE), as the Quran Foundation docs require for a
 * "Backend/server app" (https://api-docs.quran.foundation/docs/tutorials/oidc/getting-started-with-oauth2/):
 *   GET  /auth/quran/login?next=/ar/…  → Quran Foundation's sign-in page
 *   GET  /auth/quran/callback          → code exchanged here, a session is opened
 *   POST /auth/quran/logout            → refresh token revoked, session removed
 *   GET  /auth/quran/me                → {enabled, signedIn, name}
 *   /qf-user/v1/…                      → the signed-in user's User API calls, from an allowlist
 *
 * The browser holds only a random token in an HttpOnly cookie. Quran Foundation's tokens stay in
 * D1 (qid_sessions, migration 0009), encrypted with a key derived from QF_CLIENT_SECRET, and are
 * refreshed here. Off until the QURAN_ID variable is "on" (after Quran Foundation approves the
 * scopes): until then every route but /me answers 404.
 */

export interface QidEnv {
  DB: D1Database;
  QF_CLIENT_ID?: string;
  QF_CLIENT_SECRET?: string;
  /** "on" once Quran Foundation has approved the User API scopes. */
  QURAN_ID?: string;
  /** Space-separated scopes to ask for (default: SCOPES below). */
  QURAN_ID_SCOPES?: string;
}

const AUTHORIZE = "https://oauth2.quran.com/oauth2/auth"; // authorization_endpoint in the OIDC discovery
const TOKEN = "https://oauth2.quran.foundation/oauth2/token";
const REVOKE = "https://oauth2.quran.foundation/oauth2/revoke";
const JWKS = "https://oauth2.quran.foundation/.well-known/jwks.json";
const ISSUERS = new Set(["https://oauth2.quran.foundation", "https://oauth2.quran.foundation/"]);
const USER_API = "https://apis.quran.foundation/auth";
/** QuranReflect (posts, comments, users, rooms) is served by its own gateway path. */
const QR_API = "https://apis.quran.foundation/quran-reflect";
const SCOPES =
  "openid offline_access profile bookmark reading_session goal streak activity_day sync" +
  " note collection preference app_state post comment room tag user";

const SESSION_COOKIE = "qid";
const LOGIN_COOKIE = "qid_login";
const SESSION_DAYS = 60;
const LOGIN_MINUTES = 10;
const SEEN_EVERY_MS = 60 * 60 * 1000;
const MAX_BODY = 32 * 1024;

/** The User API calls the site makes, nothing else. */
const ALLOWED: [string, RegExp][] = [
  ["GET", /^\/v1\/sync$/],
  ["POST", /^\/v1\/sync$/],
  ["GET", /^\/v1\/bookmarks$/],
  ["POST", /^\/v1\/bookmarks$/],
  ["DELETE", /^\/v1\/bookmarks\/[A-Za-z0-9_-]{1,64}$/],
  ["GET", /^\/v1\/reading-sessions$/],
  ["POST", /^\/v1\/reading-sessions$/],
  ["GET", /^\/v1\/activity-days$/],
  ["POST", /^\/v1\/activity-days$/],
  ["GET", /^\/v1\/streaks$/],
  ["GET", /^\/v1\/streaks\/current-streak-days$/],
  ["GET", /^\/v1\/goals\/get-todays-plan$/],
  ["POST", /^\/v1\/goals$/],
  ["PUT", /^\/v1\/goals\/[A-Za-z0-9_-]{1,64}$/],
  ["DELETE", /^\/v1\/goals\/[A-Za-z0-9_-]{1,64}$/],
  // Private notes on ayahs (and publishing one as a QuranReflect reflection).
  ["GET", /^\/v1\/notes\/by-verse\/\d{1,3}:\d{1,3}$/],
  ["GET", /^\/v1\/notes\/count-within-range$/],
  ["POST", /^\/v1\/notes$/],
  ["PATCH", /^\/v1\/notes\/[A-Za-z0-9_-]{1,64}$/],
  ["DELETE", /^\/v1\/notes\/[A-Za-z0-9_-]{1,64}$/],
  ["POST", /^\/v1\/notes\/[A-Za-z0-9_-]{1,64}\/publish$/],
  // Collections: the visitor's named groups of bookmarks on Quran.com.
  ["GET", /^\/v1\/collections$/],
  ["POST", /^\/v1\/collections$/],
  ["GET", /^\/v1\/collections\/[A-Za-z0-9_-]{1,64}$/],
  ["POST", /^\/v1\/collections\/[A-Za-z0-9_-]{1,64}\/bookmarks$/],
  ["DELETE", /^\/v1\/collections\/[A-Za-z0-9_-]{1,64}\/bookmarks$/],
  ["GET", /^\/v1\/bookmarks\/collections$/],
  // Preferences shared with Quran.com's apps (the site syncs the colour theme).
  ["GET", /^\/v1\/preferences$/],
  ["POST", /^\/v1\/preferences$/],
  // QuranReflect, under /qf-user/qr/…: likes, comments and following authors.
  ["GET", /^\/qr\/v1\/posts\/\d{1,20}\/comments$/],
  ["POST", /^\/qr\/v1\/comments$/],
  ["POST", /^\/qr\/v1\/posts\/\d{1,20}\/toggle-like$/],
  ["POST", /^\/qr\/v1\/users\/[0-9a-fA-F-]{36}\/toggle-follow$/],
];

export const isQidRoute = (path: string): boolean =>
  /^\/auth\/quran\/(login|callback|logout|me)$/.test(path) || path.startsWith("/qf-user/");

const enabled = (env: QidEnv): boolean =>
  env.QURAN_ID === "on" && !!env.QF_CLIENT_ID && !!env.QF_CLIENT_SECRET;

// ---------- small helpers ----------

const enc = new TextEncoder();
const dec = new TextDecoder();

function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64url(s: string): Uint8Array {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}
const random = (n: number) => b64url(crypto.getRandomValues(new Uint8Array(n)));
async function sha256(text: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(text)));
}
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");

const keys = new Map<string, Promise<CryptoKey>>();
function keyFor(env: QidEnv, purpose: string): Promise<CryptoKey> {
  const id = `${purpose}:${env.QF_CLIENT_SECRET}`;
  let k = keys.get(id);
  if (!k) {
    k = crypto.subtle
      .importKey("raw", enc.encode(env.QF_CLIENT_SECRET!), "HKDF", false, ["deriveKey"])
      .then((base) =>
        crypto.subtle.deriveKey(
          {
            name: "HKDF",
            hash: "SHA-256",
            salt: enc.encode("kunuz-al-mihrab:quran-id"),
            info: enc.encode(purpose),
          },
          base,
          { name: "AES-GCM", length: 256 },
          false,
          ["encrypt", "decrypt"],
        ),
      );
    keys.set(id, k);
  }
  return k;
}
async function seal(env: QidEnv, purpose: string, value: unknown): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      await keyFor(env, purpose),
      enc.encode(JSON.stringify(value)),
    ),
  );
  const out = new Uint8Array(iv.length + ct.length);
  out.set(iv);
  out.set(ct, iv.length);
  return b64url(out);
}
async function open<T>(env: QidEnv, purpose: string, sealed: string): Promise<T | null> {
  try {
    const raw = fromB64url(sealed);
    const pt = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: raw.slice(0, 12) },
      await keyFor(env, purpose),
      raw.slice(12),
    );
    return JSON.parse(dec.decode(pt)) as T;
  } catch {
    return null;
  }
}

function cookies(request: Request): Map<string, string> {
  const out = new Map<string, string>();
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out.set(part.slice(0, i).trim(), part.slice(i + 1).trim());
  }
  return out;
}
const cookie = (name: string, value: string, maxAge: number, path = "/") =>
  `${name}=${value}; Path=${path}; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });

/** Only a path on this site: no other host, no protocol-relative address. */
function safeNext(next: string | null): string {
  if (!next || !next.startsWith("/") || next.length > 512) return "/ar";
  // Read it the way a browser will: "//host", "/\\host" and "/<tab>/host" all lead to another site.
  const here = "https://site.invalid";
  const u = URL.canParse(next, here) ? new URL(next, here) : null;
  return u?.origin === here ? u.pathname + u.search + u.hash : "/ar";
}
function redirect(location: string, setCookies: string[] = []): Response {
  const headers = new Headers({ location, "cache-control": "no-store" });
  for (const c of setCookies) headers.append("set-cookie", c);
  return new Response(null, { status: 302, headers });
}
/** Writes and the user API come only from this site's own pages. */
function sameSite(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin) return origin === new URL(request.url).origin;
  return request.method === "GET";
}
const basic = (env: QidEnv) => `Basic ${btoa(`${env.QF_CLIENT_ID}:${env.QF_CLIENT_SECRET}`)}`;

// ---------- id token ----------

interface IdClaims {
  iss?: string;
  sub?: string;
  aud?: string | string[];
  exp?: number;
  nonce?: string;
}
let jwks: { at: number; keys: (JsonWebKey & { kid?: string })[] } | null = null;
async function verifyIdToken(env: QidEnv, token: string, nonce: string): Promise<IdClaims | null> {
  const [h, p, s] = token.split(".");
  if (!h || !p || !s) return null;
  const header = JSON.parse(dec.decode(fromB64url(h))) as { alg?: string; kid?: string };
  if (header.alg !== "RS256") return null;
  if (!jwks || Date.now() - jwks.at > 6 * 3600_000 || !jwks.keys.some((k) => k.kid === header.kid)) {
    const r = await fetch(JWKS);
    if (!r.ok) return null;
    jwks = { at: Date.now(), keys: ((await r.json()) as { keys: (JsonWebKey & { kid?: string })[] }).keys };
  }
  const jwk = jwks.keys.find((k) => k.kid === header.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, fromB64url(s), enc.encode(`${h}.${p}`));
  if (!ok) return null;
  const c = JSON.parse(dec.decode(fromB64url(p))) as IdClaims;
  const aud = Array.isArray(c.aud) ? c.aud : [c.aud];
  if (!c.iss || !ISSUERS.has(c.iss) || !aud.includes(env.QF_CLIENT_ID) || c.nonce !== nonce) return null;
  if (!c.exp || c.exp * 1000 < Date.now() - 60_000 || !c.sub) return null;
  return c;
}

// ---------- sessions ----------

interface Tokens {
  access: string;
  refresh: string | null;
  /** The scopes Quran Foundation granted (missing for sessions made before 2026-12-18). */
  scope?: string;
}
interface Session {
  id: string;
  sub: string;
  name: string | null;
  tokens: Tokens;
  accessExpires: number;
  lastSeen: number;
}

async function loadSession(env: QidEnv, request: Request): Promise<Session | null> {
  const token = cookies(request).get(SESSION_COOKIE);
  if (!token || token.length > 100) return null;
  const id = hex(await sha256(token));
  const row = await env.DB.prepare(
    "SELECT id, sub, name, tokens, access_expires, last_seen FROM qid_sessions WHERE id = ?",
  )
    .bind(id)
    .first<{
      id: string;
      sub: string;
      name: string | null;
      tokens: string;
      access_expires: number;
      last_seen: number;
    }>();
  if (!row) return null;
  const tokens = await open<Tokens>(env, "tokens", row.tokens);
  if (!tokens) return null;
  return {
    id,
    sub: row.sub,
    name: row.name,
    tokens,
    accessExpires: row.access_expires,
    lastSeen: row.last_seen,
  };
}

async function saveTokens(env: QidEnv, s: Session): Promise<void> {
  await env.DB.prepare("UPDATE qid_sessions SET tokens = ?, access_expires = ?, last_seen = ? WHERE id = ?")
    .bind(await seal(env, "tokens", s.tokens), s.accessExpires, Date.now(), s.id)
    .run();
}
const dropSession = (env: QidEnv, id: string) =>
  env.DB.prepare("DELETE FROM qid_sessions WHERE id = ?").bind(id).run();

interface TokenAnswer {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  id_token?: string;
  error?: string;
}
async function tokenCall(
  env: QidEnv,
  body: Record<string, string>,
): Promise<{ status: number; data: TokenAnswer }> {
  const r = await fetch(TOKEN, {
    method: "POST",
    headers: { authorization: basic(env), "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body),
    signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
  }).catch(() => null);
  const data = ((await r?.json().catch(() => ({}))) ?? {}) as TokenAnswer;
  return { status: r?.status ?? 0, data };
}

/** Quran Foundation could not answer: the visitor stays signed in and tries later. */
const LATER = Symbol("later");
type Access = string | null | typeof LATER;
type Keep = (job: Promise<unknown>) => void;
const TOKEN_TIMEOUT_MS = 15_000;
const REFRESH_RETRY_MS = 30_000;

/** One refresh at a time for each session: the refresh token changes every time it is used. */
const refreshing = new Map<string, Promise<Access>>();
const retryAfter = new Map<string, number>();

/** A fresh access token, refreshed when it ends within a minute; null = signed out. */
async function accessToken(env: QidEnv, s: Session, keep: Keep, force = false): Promise<Access> {
  if (!force && s.accessExpires > Date.now() + 60_000) return s.tokens.access;
  if ((retryAfter.get(s.id) ?? 0) > Date.now()) return LATER;
  retryAfter.delete(s.id);
  let job = refreshing.get(s.id);
  if (!job) {
    job = refresh(env, s).finally(() => refreshing.delete(s.id));
    refreshing.set(s.id, job);
    // Finishes even when the visitor leaves, so the new refresh token is always saved.
    keep(job);
  }
  return job;
}

async function refresh(env: QidEnv, s: Session): Promise<Access> {
  if (!s.tokens.refresh) return null;
  const { status, data } = await tokenCall(env, {
    grant_type: "refresh_token",
    refresh_token: s.tokens.refresh,
  });
  if (!data.access_token) {
    if (status !== 400 && status !== 401) {
      retryAfter.set(s.id, Date.now() + REFRESH_RETRY_MS);
      return LATER;
    }
    // invalid_grant: the refresh token was revoked or expired. Another copy of the site may have
    // just rotated it, so look again (and once more a moment later) before giving up.
    for (const wait of [0, 1000]) {
      if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
      const again = await env.DB.prepare("SELECT tokens, access_expires FROM qid_sessions WHERE id = ?")
        .bind(s.id)
        .first<{ tokens: string; access_expires: number }>();
      const t = again ? await open<Tokens>(env, "tokens", again.tokens) : null;
      if (t && t.refresh !== s.tokens.refresh && again!.access_expires > Date.now() + 60_000) return t.access;
    }
    await dropSession(env, s.id);
    return null;
  }
  s.tokens = {
    access: data.access_token,
    refresh: data.refresh_token ?? s.tokens.refresh,
    scope: data.scope ?? s.tokens.scope,
  };
  s.accessExpires = Date.now() + (data.expires_in ?? 3600) * 1000;
  await saveTokens(env, s);
  return s.tokens.access;
}

// ---------- routes ----------

async function login(request: Request, env: QidEnv): Promise<Response> {
  const url = new URL(request.url);
  const state = random(32);
  const verifier = random(48);
  const nonce = random(24);
  const challenge = b64url(await sha256(verifier));
  const sealed = await seal(env, "login", {
    state,
    verifier,
    nonce,
    next: safeNext(url.searchParams.get("next")),
  });
  const auth = new URL(AUTHORIZE);
  auth.search = new URLSearchParams({
    response_type: "code",
    client_id: env.QF_CLIENT_ID!,
    redirect_uri: `${url.origin}/auth/quran/callback`,
    scope: env.QURAN_ID_SCOPES || SCOPES,
    state,
    nonce,
    code_challenge: challenge,
    code_challenge_method: "S256",
  }).toString();
  return redirect(auth.toString(), [cookie(LOGIN_COOKIE, sealed, LOGIN_MINUTES * 60, "/auth/quran")]);
}

function withQuery(next: string, key: string, value: string): string {
  const u = new URL(next, "https://x");
  u.searchParams.set(key, value);
  return u.pathname + u.search + u.hash;
}

async function callback(request: Request, env: QidEnv): Promise<Response> {
  const url = new URL(request.url);
  const clear = cookie(LOGIN_COOKIE, "", 0, "/auth/quran");
  const stored = await open<{ state: string; verifier: string; nonce: string; next: string }>(
    env,
    "login",
    cookies(request).get(LOGIN_COOKIE) ?? "",
  );
  const next = stored?.next ?? "/ar";
  const error = url.searchParams.get("error");
  if (error) {
    // Cancel on the sign-in page: back where they were, still signed out, no message.
    console.info(
      JSON.stringify({ route: "quran-id", error, detail: url.searchParams.get("error_description") }),
    );
    return redirect(error === "access_denied" ? next : withQuery(next, "qid", "failed"), [clear]);
  }
  const state = url.searchParams.get("state");
  const code = url.searchParams.get("code");
  if (!stored || !state || state !== stored.state || !code)
    return redirect(withQuery(next, "qid", "failed"), [clear]);

  const { data } = await tokenCall(env, {
    grant_type: "authorization_code",
    code,
    redirect_uri: `${url.origin}/auth/quran/callback`,
    code_verifier: stored.verifier,
  });
  if (!data.access_token || !data.id_token) {
    console.info(JSON.stringify({ route: "quran-id", error: data.error ?? "no token" }));
    return redirect(withQuery(next, "qid", "failed"), [clear]);
  }
  const claims = await verifyIdToken(env, data.id_token, stored.nonce);
  if (!claims?.sub) return redirect(withQuery(next, "qid", "failed"), [clear]);

  let name: string | null = null;
  try {
    const r = await fetch(`${USER_API}/v1/users/profile`, {
      headers: { "x-auth-token": data.access_token, "x-client-id": env.QF_CLIENT_ID! },
    });
    if (r.ok) {
      const p = (await r.json()) as { firstName?: string; fullName?: string; username?: string };
      name = (p.firstName || p.fullName || p.username || "").trim().slice(0, 60) || null;
    }
  } catch {
    // the greeting is optional
  }

  const token = random(32);
  const now = Date.now();
  await env.DB.prepare(
    "INSERT INTO qid_sessions (id, sub, name, tokens, access_expires, created_at, last_seen) VALUES (?, ?, ?, ?, ?, ?, ?)",
  )
    .bind(
      hex(await sha256(token)),
      claims.sub,
      name,
      await seal(env, "tokens", {
        access: data.access_token,
        refresh: data.refresh_token ?? null,
        scope: data.scope || env.QURAN_ID_SCOPES || SCOPES,
      }),
      now + (data.expires_in ?? 3600) * 1000,
      now,
      now,
    )
    .run();
  return redirect(withQuery(next, "qid", "in"), [clear, cookie(SESSION_COOKIE, token, SESSION_DAYS * 86400)]);
}

async function logout(request: Request, env: QidEnv): Promise<Response> {
  if (!sameSite(request)) return json({ error: "forbidden" }, 403);
  const s = await loadSession(env, request);
  if (s) {
    if (s.tokens.refresh) {
      await fetch(REVOKE, {
        method: "POST",
        headers: { authorization: basic(env), "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token: s.tokens.refresh, token_type_hint: "refresh_token" }),
      }).catch(() => undefined);
    }
    await dropSession(env, s.id);
  }
  return json({ signedIn: false }, 200, { "set-cookie": cookie(SESSION_COOKIE, "", 0) });
}

async function me(request: Request, env: QidEnv): Promise<Response> {
  if (!enabled(env)) return json({ enabled: false, signedIn: false });
  const s = await loadSession(env, request);
  if (!s) return json({ enabled: true, signedIn: false });
  // The granted scopes tell the page which features this sign-in allows (older sign-ins lack the
  // ones added later and are asked to sign in again for them).
  const scopes = (s.tokens.scope ?? "openid bookmark reading_session goal streak activity_day sync")
    .split(/\s+/)
    .filter((x) => /^[a-z_.]{1,40}$/.test(x));
  return json({
    enabled: true,
    signedIn: true,
    name: s.name,
    user: hex(await sha256(s.sub)).slice(0, 16),
    scopes,
  });
}

async function userApi(request: Request, env: QidEnv, keep: Keep): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.slice("/qf-user".length);
  if (!ALLOWED.some(([m, re]) => m === request.method && re.test(path)))
    return json({ error: "not found" }, 404);
  if (request.headers.get("x-kunuz-qid") !== "1" || !sameSite(request))
    return json({ error: "forbidden" }, 403);
  const s = await loadSession(env, request);
  if (!s) return json({ signedIn: false }, 401);

  let body: string | undefined;
  if (request.method !== "GET") {
    // DELETE may carry a body too (removing a bookmark from a collection by its ayah).
    body = (await request.text()) || undefined;
    if (body && body.length > MAX_BODY) return json({ error: "too large" }, 413);
  }
  const call = async (force: boolean): Promise<Response | null | typeof LATER> => {
    const access = await accessToken(env, s, keep, force);
    if (access === LATER) return LATER;
    if (!access) return null;
    const headers: Record<string, string> = { "x-auth-token": access, "x-client-id": env.QF_CLIENT_ID! };
    if (body !== undefined) headers["content-type"] = "application/json";
    const tz = request.headers.get("x-timezone");
    if (tz && /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){0,2}$/.test(tz)) headers["x-timezone"] = tz;
    const target = path.startsWith("/qr/") ? `${QR_API}${path.slice(3)}` : `${USER_API}${path}`;
    return fetch(`${target}${url.search}`, {
      method: request.method,
      headers,
      ...(body ? { body } : {}),
    });
  };
  let res = await call(false);
  if (res !== LATER && res?.status === 401 && res.headers.get("x-qf-error-code") !== "user_deleted")
    res = await call(true);
  if (res === LATER) return json({ error: "unavailable" }, 503);
  if (!res || (res.status === 401 && res.headers.get("x-qf-error-code") === "user_deleted")) {
    await dropSession(env, s.id);
    return json({ signedIn: false }, 401, { "set-cookie": cookie(SESSION_COOKIE, "", 0) });
  }
  if (Date.now() - s.lastSeen > SEEN_EVERY_MS)
    await env.DB.prepare("UPDATE qid_sessions SET last_seen = ? WHERE id = ?").bind(Date.now(), s.id).run();
  const headers = new Headers({
    "content-type": res.headers.get("content-type") ?? "application/json",
    "cache-control": "no-store",
  });
  const at = res.headers.get("x-mutation-at");
  if (at) headers.set("x-mutation-at", at);
  return new Response(res.body, { status: res.status, headers });
}

export async function handleQuranId(
  request: Request,
  env: QidEnv,
  ctx?: ExecutionContext,
): Promise<Response> {
  const path = new URL(request.url).pathname;
  try {
    if (path === "/auth/quran/me" && request.method === "GET") return await me(request, env);
    if (!enabled(env)) return json({ error: "not found" }, 404);
    if (path === "/auth/quran/login" && request.method === "GET") return await login(request, env);
    if (path === "/auth/quran/callback" && request.method === "GET") return await callback(request, env);
    if (path === "/auth/quran/logout" && request.method === "POST") return await logout(request, env);
    if (path.startsWith("/qf-user/")) return await userApi(request, env, (job) => ctx?.waitUntil(job));
    return json({ error: "not found" }, 404);
  } catch (err) {
    console.error(JSON.stringify({ level: "error", route: "quran-id", error: String(err) }));
    return json({ error: "unavailable" }, 503);
  }
}

/** Hourly: forget sessions unused for SESSION_DAYS. */
export async function cleanQuranIdSessions(env: QidEnv, now: Date): Promise<void> {
  await env.DB.prepare("DELETE FROM qid_sessions WHERE last_seen < ?")
    .bind(now.getTime() - SESSION_DAYS * 86400_000)
    .run();
}
