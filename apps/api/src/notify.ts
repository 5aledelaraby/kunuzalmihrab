/**
 * Visit notifications to the owner's Telegram (owner request 2026-12-10).
 *
 *   POST /t   body: {"e":"visit","p":"/ar/quran/36","r":"https://www.google.com/…"}
 *                   {"e":"play","s":36,"rid":123}   {"e":"download","s":36,"rid":123}
 *                   {"e":"message","n":"name","c":"contact","m":"suggestion"}  (the contact form)
 *
 * What a message holds: approximate city and country (from Cloudflare's network data), device and
 * browser family, the referring site's host name, the page path, and surah and reciter names looked
 * up in the site's own catalogue. Never the IP address. The only free text is what a visitor types
 * into the contact form, sent as plain text with lengths capped.
 * Sent only when TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID are set; otherwise /t does nothing.
 */

type Fetcher = (input: Request | string, init?: RequestInit) => Promise<Response>;
export interface NotifyEnv {
  ASSETS: { fetch: (r: Request) => Promise<Response> };
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
}
interface Ctx {
  waitUntil(p: Promise<unknown>): void;
}
interface CatalogData {
  surahs?: { n: number; ar: string }[];
  recitations?: { id: number; reciterAr: string; surahs: number[] }[];
}
type Geo = { city?: string; country?: string; region?: string };

const PATH = /^\/[a-z0-9/-]{0,120}$/;
const MAX_BODY = 2048;
const PER_MINUTE = 20;
const recent = new Map<string, { minute: number; count: number }>();

const noContent = () => new Response(null, { status: 204 });

/** Crawlers, previews and automated browsers send nothing (they are not visitors). */
export const isBot = (ua: string) =>
  !ua ||
  /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|pagespeed|monitor|curl|wget|python/i.test(
    ua,
  );

/** Small per-isolate limit so a single client cannot flood the chat. The key is not stored elsewhere. */
function allowed(key: string, now = Date.now()): boolean {
  const minute = Math.floor(now / 60_000);
  const e = recent.get(key);
  if (!e || e.minute !== minute) {
    if (recent.size > 5000) recent.clear();
    recent.set(key, { minute, count: 1 });
    return true;
  }
  e.count += 1;
  return e.count <= PER_MINUTE;
}

export function deviceOf(ua: string): string {
  const os = /iPhone|iPad/.test(ua)
    ? "iPhone/iPad"
    : /Android/.test(ua)
      ? "Android"
      : /Windows/.test(ua)
        ? "Windows"
        : /Mac OS X/.test(ua)
          ? "Mac"
          : /Linux/.test(ua)
            ? "Linux"
            : "؟";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /SamsungBrowser/.test(ua)
      ? "Samsung"
      : /CriOS|Chrome\//.test(ua)
        ? "Chrome"
        : /FxiOS|Firefox\//.test(ua)
          ? "Firefox"
          : /Safari\//.test(ua)
            ? "Safari"
            : "";
  const mobile = /Mobi|iPhone|Android/.test(ua) ? "📱 موبايل" : "💻 كمبيوتر";
  return [mobile, os, browser].filter(Boolean).join(" · ");
}

export function placeOf(geo: Geo): string {
  let country = geo.country ?? "";
  try {
    if (country) country = new Intl.DisplayNames(["ar"], { type: "region" }).of(country) ?? country;
  } catch {
    // keep the code
  }
  return (
    [geo.city, geo.region !== geo.city ? geo.region : undefined, country].filter(Boolean).join("، ") ||
    "غير معروف"
  );
}

/** Visitor text: plain, no control characters, trimmed and capped. */
function clean(v: unknown, max: number): string {
  if (typeof v !== "string") return "";
  return (
    v
      // eslint-disable-next-line no-control-regex -- removing control characters is the point
      .replace(/[\u0000-\u0008\u000B-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, "")
      .trim()
      .slice(0, max)
  );
}

function referrerHost(r: unknown, selfHost: string): string | null {
  if (typeof r !== "string" || !r) return null;
  try {
    const h = new URL(r).hostname.replace(/^www\./, "");
    return h && h !== selfHost.replace(/^www\./, "") ? h : null;
  } catch {
    return null;
  }
}

async function catalog(env: NotifyEnv, request: Request): Promise<CatalogData> {
  try {
    const res = await env.ASSETS.fetch(new Request(new URL("/data/catalog.json", request.url)));
    return res.ok ? ((await res.json()) as CatalogData) : {};
  } catch {
    return {};
  }
}

/** Build the message text, or null for an event that should not be sent. */
export async function messageFor(
  body: Record<string, unknown>,
  request: Request,
  env: NotifyEnv,
): Promise<string | null> {
  const geo = ((request as unknown as { cf?: Geo }).cf ?? {}) as Geo;
  const where = `📍 ${placeOf(geo)}`;
  const device = deviceOf(request.headers.get("user-agent") ?? "");
  const host = new URL(request.url).hostname;

  if (body.e === "visit") {
    const path = typeof body.p === "string" && PATH.test(body.p) ? body.p : null;
    if (!path) return null;
    const from = referrerHost(body.r, host);
    return [
      "👤 زائر جديد",
      where,
      device,
      `🔗 ${from ? `جاي من: ${from}` : "دخول مباشر"}`,
      `📄 ${path}`,
    ].join("\n");
  }
  if (body.e === "message") {
    const m = clean(body.m, 1000);
    if (!m) return null;
    const n = clean(body.n, 80);
    const c = clean(body.c, 120);
    return ["💬 رسالة من صفحة التواصل", n ? `👤 ${n}` : null, c ? `📞 ${c}` : null, "", m, "", where, device]
      .filter((x) => x !== null)
      .join("\n");
  }
  if (body.e === "play" || body.e === "download") {
    const s = Number(body.s);
    const rid = Number(body.rid);
    if (!Number.isInteger(s) || s < 1 || s > 114 || !Number.isInteger(rid)) return null;
    const c = await catalog(env, request);
    const surah = c.surahs?.find((x) => x.n === s)?.ar;
    const rec = c.recitations?.find((r) => r.id === rid && r.surahs.includes(s));
    if (!surah || !rec) return null;
    const what = body.e === "play" ? "🎧 بدأ يسمع" : "⬇️ حمّل للاستماع بدون إنترنت";
    return [what, `سورة ${surah} — ${rec.reciterAr}`, where, device].join("\n");
  }
  return null;
}

export async function handleNotify(
  request: Request,
  env: NotifyEnv,
  ctx: Ctx,
  upstream: Fetcher = fetch,
): Promise<Response> {
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID)
    return new Response(null, { status: request.url.endsWith("?form") ? 503 : 204 });
  const origin = request.headers.get("origin");
  const self = new URL(request.url).origin;
  if (origin && origin !== self) return new Response(null, { status: 403 });
  if (isBot(request.headers.get("user-agent") ?? "")) return noContent();
  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  if (!allowed(ip)) return noContent();
  const raw = await request.text();
  if (raw.length > MAX_BODY) return new Response(null, { status: 413 });
  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return noContent();
    body = parsed as Record<string, unknown>;
  } catch {
    return noContent();
  }
  const text = await messageFor(body, request, env);
  if (!text) return noContent();
  ctx.waitUntil(
    upstream(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text, disable_web_page_preview: true }),
    })
      .then((r) => {
        if (!r.ok) console.error(JSON.stringify({ level: "error", route: "notify", status: r.status }));
      })
      .catch((err: unknown) =>
        console.error(JSON.stringify({ level: "error", route: "notify", error: String(err) })),
      ),
  );
  return noContent();
}
