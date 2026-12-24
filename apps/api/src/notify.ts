/**
 * Visit notifications to the owner's Telegram (owner request 2026-12-10).
 *
 *   POST /t   body: {"e":"visit","p":"/ar/quran/36","r":"https://www.google.com/…","n":3,"f":12,
 *                    "sc":"390x844@3","lg":"ar-EG","m":"SM-S918B","pv":"14.0.0","app":1}
 *                   {"e":"leave","d":245,"c":6,"pg":["/ar/quran/36", …]}
 *                   {"e":"play","s":36,"rid":123}   {"e":"download","s":36,"rid":123}
 *                   {"e":"message","n":"name","c":"contact","m":"suggestion"}  (the contact form)
 *
 * What a message holds (owner request 2026-12-10, "every detail you can"): approximate place from
 * Cloudflare's network data (city, region, postal area, country, network provider, local time, a
 * map link to the approximate area), device, system, browser and screen, language, whether the
 * visitor is new or returning (visit number and days since the first visit, kept in their own
 * browser), where they came from, the pages they opened and how long the visit lasted, what they
 * listened to or downloaded, and daily/total visit counts (kept by the notification hub, counts only).
 * Messages go through the hub (src/notify-hub.ts): instant up to a limit a minute, then a summary.
 * Never the IP address. The only free text is what a visitor types into the contact form.
 * Sent only when TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID are set; otherwise /t does nothing.
 * The contact form waits for the answer: 204 only when its message reached Telegram, so the page never
 * says "sent" for a message that was lost.
 */

import type { HubEvent } from "./notify-hub";

type Fetcher = (input: Request | string, init?: RequestInit) => Promise<Response>;
export interface NotifyEnv {
  ASSETS: { fetch: (r: Request) => Promise<Response> };
  /** The notification hub (src/notify-hub.ts): rate, summaries and visit counts for the whole site. */
  NOTIFY_HUB?: DurableObjectNamespace;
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
type Geo = {
  city?: string;
  country?: string;
  region?: string;
  postalCode?: string;
  timezone?: string;
  latitude?: string;
  longitude?: string;
  asOrganization?: string;
};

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

const ver = (m: RegExpMatchArray | null) => (m?.[1] ?? "").replace(/_/g, ".");

/** The app whose built-in browser opened the page, when it is one we can name. */
function inAppName(ua: string): string | null {
  if (/FBAN|FBAV|FB_IAB/.test(ua)) return "فيسبوك";
  if (/Instagram/.test(ua)) return "إنستجرام";
  if (/GSA\//.test(ua)) return "تطبيق جوجل";
  if (/TikTok|musical_ly/.test(ua)) return "تيك توك";
  if (/\bLine\//.test(ua)) return "لاين";
  if (/Snapchat/.test(ua)) return "سناب شات";
  if (/Twitter/.test(ua)) return "إكس";
  if (/LinkedInApp/.test(ua)) return "لينكد إن";
  return null;
}

/** Where the page was opened: the installed app, an app's built-in browser, or a normal browser. */
export function openFrom(ua: string, installed: boolean): string {
  if (installed) return "تطبيق مثبت";
  const app = inAppName(ua);
  return app ? `متصفح جوه تطبيق (${app})` : "متصفح عادي";
}

export function deviceOf(ua: string, model?: string, platformVersion?: string): string {
  const android = ua.match(/Android ([\d.]+)/);
  const ios = ua.match(/(?:iPhone|CPU) OS ([\d_]+)/);
  const os = /iPhone/.test(ua)
    ? `iPhone · iOS ${ver(ios)}`
    : /iPad/.test(ua)
      ? `iPad · iPadOS ${ver(ios)}`
      : android
        ? `Android ${platformVersion?.split(".")[0] || ver(android)}`
        : /Windows/.test(ua)
          ? "Windows"
          : /Mac OS X/.test(ua)
            ? "Mac"
            : /CrOS/.test(ua)
              ? "ChromeOS"
              : /Linux/.test(ua)
                ? "Linux"
                : "نظام غير معروف";
  // Android browsers name the phone model in the user agent unless they hide it ("K").
  const uaModel = ua.match(/Android [\d.]+; (?:[a-z]{2}-[a-z]{2}; )?([^;)]+?)(?: Build|\))/i)?.[1];
  const phone = model || (uaModel && uaModel !== "K" ? uaModel : "");
  const browser = /Edg\//.test(ua)
    ? `Edge ${ver(ua.match(/Edg\/(\d+)/))}`
    : /SamsungBrowser/.test(ua)
      ? `Samsung Internet ${ver(ua.match(/SamsungBrowser\/(\d+)/))}`
      : /OPR\//.test(ua)
        ? "Opera"
        : inAppName(ua)
          ? `متصفح ${inAppName(ua)}`
          : /CriOS|Chrome\//.test(ua)
            ? `Chrome ${ver(ua.match(/(?:CriOS|Chrome)\/(\d+)/))}`
            : /FxiOS|Firefox\//.test(ua)
              ? `Firefox ${ver(ua.match(/(?:FxiOS|Firefox)\/(\d+)/))}`
              : /Safari\//.test(ua)
                ? `Safari ${ver(ua.match(/Version\/(\d+)/))}`
                : "";
  const kind =
    /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua))
      ? "📲 تابلت"
      : /Mobi|iPhone|Android/.test(ua)
        ? "📱 موبايل"
        : "💻 كمبيوتر";
  return [kind, os, phone, browser].filter(Boolean).join(" · ").trim();
}

/** Country name in Arabic (summaries group visits by it). */
function countryOf(geo: Geo): string {
  if (!geo.country) return "غير معروف";
  try {
    return new Intl.DisplayNames(["ar"], { type: "region" }).of(geo.country) ?? geo.country;
  } catch {
    return geo.country;
  }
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

/** Extra place lines: postal area, provider, local time, and a map link to the approximate area. */
function placeDetails(geo: Geo, now = new Date()): string[] {
  const lines: string[] = [];
  const net = [
    geo.postalCode ? `الرمز البريدي ${geo.postalCode}` : "",
    geo.asOrganization ? `الشبكة: ${geo.asOrganization}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  if (net) lines.push(`🌐 ${net}`);
  if (geo.timezone) {
    try {
      const t = new Intl.DateTimeFormat("ar-EG", { timeStyle: "short", timeZone: geo.timezone }).format(now);
      lines.push(`🕒 الوقت عنده: ${t}`);
    } catch {
      // unknown zone
    }
  }
  if (geo.latitude && geo.longitude) {
    const lat = Number(geo.latitude).toFixed(2);
    const lon = Number(geo.longitude).toFixed(2);
    lines.push(`🗺️ المنطقة التقريبية: https://maps.google.com/?q=${lat},${lon}`);
  }
  return lines;
}

const num = (v: number) => v.toLocaleString("ar-EG");

function durationOf(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h) return `${num(h)} س ${num(m)} د`;
  if (m) return `${num(m)} د ${num(s)} ث`;
  return `${num(s)} ث`;
}

const AR_PAGES: Record<string, string> = {
  "": "الرئيسية",
  quran: "فهرس القرآن",
  "quran/fahras": "فهرس السور",
  "quran/sajdah": "آيات السجدة",
  "quran/juz": "الأجزاء",
  prayer: "مواقيت الصلاة",
  adhkar: "الأذكار",
  asmaa: "أسماء الله الحسنى",
  duas: "أدعية القرآن",
  hadith: "الأحاديث",
  hifz: "الحفظ والتسميع",
  tajweed: "التجويد",
  "tajweed/practice": "تدريب التجويد",
  "tajweed/check": "فاحص التلاوة",
  topics: "موضوعات القرآن",
  stories: "قصص القرآن",
  khatma: "الختمة",
  games: "اختبر حفظك",
  media: "فيديو الآيات",
  radio: "إذاعة القرآن",
  guides: "الأدلة والمقالات",
  explore: "اكتشف",
  bookmarks: "الآيات المحفوظة",
  install: "تثبيت التطبيق",
  qibla: "القبلة",
  search: "البحث",
  reciters: "القرّاء",
  library: "المكتبة",
  encyclopedia: "الموسوعة",
  contact: "التواصل",
  privacy: "الخصوصية",
  terms: "الشروط",
  sources: "المصادر",
};

/** A readable name for a site path: "سورة يس", "مواقيت الصلاة"… (falls back to the path). */
function pageName(path: string, c: CatalogData): string {
  const m = /^\/([a-z]{2})(?:\/(.*))?$/.exec(path);
  if (!m) return path;
  const rest = m[2] ?? "";
  const lang = m[1] === "ar" ? "" : ` (${m[1]!.toUpperCase()})`;
  const surah = /^quran\/(\d{1,3})(?:\/(\d{1,3}))?$/.exec(rest);
  if (surah) {
    const name = c.surahs?.find((x) => x.n === Number(surah[1]))?.ar;
    const ayah = surah[2] ? `، الآية ${num(Number(surah[2]))}` : "";
    if (name) return `سورة ${name}${ayah}${lang}`;
  }
  const juz = /^quran\/juz\/(\d+)$/.exec(rest);
  if (juz) return `الجزء ${num(Number(juz[1]))}${lang}`;
  const page = /^quran\/page\/(\d+)$/.exec(rest);
  if (page) return `صفحة المصحف ${num(Number(page[1]))}${lang}`;
  if (rest.startsWith("reciters/")) return `صفحة قارئ${lang}`;
  if (AR_PAGES[rest]) return AR_PAGES[rest] + lang;
  // A page inside a section: the section's name and the page's own address in it.
  const at = rest.indexOf("/");
  const section = at > 0 ? AR_PAGES[rest.slice(0, at)] : undefined;
  return section ? `${section}: ${rest.slice(at + 1)}${lang}` : path;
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

/**
 * Where the visit came from, named: search engines, AI assistants, social apps, messaging, video,
 * or the other site's own domain. Ordered most specific first, so "gemini.google.com" reads as an AI
 * assistant and not as Google.
 */
export function referrerKind(host: string | null): string {
  if (!host) return "دخول مباشر";
  const h = host.toLowerCase().replace(/^www\./, "");
  const on = (domain: string) => h === domain || h.endsWith(`.${domain}`);
  // AI assistants first: their hosts sit under google.com / microsoft.com.
  if (on("chatgpt.com") || on("chat.openai.com")) return "مساعد AI — ChatGPT";
  if (on("perplexity.ai")) return "مساعد AI — Perplexity";
  if (h === "gemini.google.com") return "مساعد AI — Gemini";
  if (h === "copilot.microsoft.com") return "مساعد AI — Copilot";
  if (on("claude.ai")) return "مساعد AI — Claude";
  // Search engines.
  if (on("google.com") || /(^|\.)google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(h)) return "جوجل";
  if (on("bing.com")) return "بينج";
  if (on("duckduckgo.com")) return "دك دك جو";
  if (on("yahoo.com")) return "ياهو";
  if (on("yandex.com") || on("yandex.ru")) return "ياندكس";
  if (on("baidu.com")) return "بايدو";
  // Social.
  if (on("facebook.com") || h === "fb.me" || h === "fb.com") return "فيسبوك";
  if (on("instagram.com")) return "إنستجرام";
  if (on("tiktok.com")) return "تيك توك";
  if (on("twitter.com") || on("x.com") || h === "t.co") return "إكس";
  if (on("snapchat.com")) return "سناب شات";
  if (on("linkedin.com") || h === "lnkd.in") return "لينكد إن";
  if (on("reddit.com")) return "ريديت";
  if (on("pinterest.com") || on("pin.it")) return "بينتريست";
  // Messaging.
  if (on("whatsapp.com") || h === "wa.me") return "واتساب";
  if (on("telegram.org") || on("t.me") || on("telegram.me")) return "تيليجرام";
  if (on("signal.org") || h === "signal.me") return "سيجنال";
  // Video.
  if (on("youtube.com") || h === "youtu.be") return "يوتيوب";
  return "موقع آخر";
}

/** Campaign tags from the landing URL, when the visitor arrived with any. */
export function campaignOf(search: string): string {
  if (!search) return "";
  const q = new URLSearchParams(search.slice(0, 400));
  const clean = (v: string | null) =>
    (v ?? "")
      .replace(/[^\p{L}\p{N}._\- ]/gu, "")
      .trim()
      .slice(0, 40);
  const parts = [
    ["source", clean(q.get("utm_source"))],
    ["medium", clean(q.get("utm_medium"))],
    ["campaign", clean(q.get("utm_campaign"))],
  ]
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v}`);
  return parts.join(" · ");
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
  return (await eventFor(body, request, env))?.text ?? null;
}

/** The event for the hub: its message, and what a summary needs (kind, new visitor, place, label). */
export async function eventFor(
  body: Record<string, unknown>,
  request: Request,
  env: NotifyEnv,
): Promise<HubEvent | null> {
  const geo = ((request as unknown as { cf?: Geo }).cf ?? {}) as Geo;
  const where = `📍 ${placeOf(geo)}`;
  const ua = request.headers.get("user-agent") ?? "";
  const device = deviceOf(ua);
  const host = new URL(request.url).hostname;

  if (body.e === "visit") {
    const path = typeof body.p === "string" && PATH.test(body.p) ? body.p : null;
    if (!path) return null;
    const from = referrerHost(body.r, host);
    const n = Number(body.n);
    const f = Number(body.f);
    const visits = Number.isInteger(n) && n > 0 && n < 1e6 ? n : 1;
    const isNew = visits === 1;
    const days = Number.isInteger(f) && f >= 0 && f < 1e5 ? f : 0;
    const who = isNew
      ? "🆕 زائر جديد"
      : `🔁 زائر عائد — الزيارة رقم ${num(visits)}${days ? ` (أول زيارة منذ ${num(days)} يوم)` : " (أول زيارة اليوم)"}`;
    const model = clean(body.m, 40);
    const pv = clean(body.pv, 20);
    const sc =
      typeof body.sc === "string" && /^\d{2,5}x\d{2,5}@[\d.]{1,4}$/.test(body.sc)
        ? body.sc.replace("x", "×")
        : "";
    const lg = clean(body.lg, 20);
    const tz = typeof body.tz === "string" && /^[A-Za-z+\-/:0-9]{2,20}$/.test(body.tz) ? body.tz : "";
    const extra = [sc ? `شاشة ${sc}` : "", lg ? `اللغة ${lg}` : "", tz ? `توقيت ${tz}` : ""]
      .filter(Boolean)
      .join(" · ");
    const campaign = campaignOf(clean(body.u, 200));
    const c = await catalog(env, request);
    const text = [
      who,
      where,
      ...placeDetails(geo),
      deviceOf(ua, model, pv),
      extra ? `🖥️ ${extra}` : null,
      `🔗 ${from ? `جاء من: ${referrerKind(from)} — ${from}` : referrerKind(null)}`,
      campaign ? `🏷️ حملة — ${campaign}` : null,
      `🚪 فتح من: ${openFrom(ua, body.app === 1)}`,
      `📄 فتح: ${pageName(path, c)}`,
      `🧭 المسار: ${path}`,
    ]
      .filter((x): x is string => Boolean(x))
      .join("\n");
    return { text, kind: "visit", isNew, place: countryOf(geo), label: pageName(path, c) };
  }
  if (body.e === "leave") {
    const d = Number(body.d);
    const count = Number(body.c);
    if (!Number.isFinite(d) || d < 1 || d > 86_400 || !Array.isArray(body.pg)) return null;
    const c = await catalog(env, request);
    const pages = (body.pg as unknown[])
      .filter((p): p is string => typeof p === "string" && PATH.test(p))
      .slice(-8)
      .map((p) => `• ${pageName(p, c)}`);
    const text = [
      `⏱️ مدة الزيارة: ${durationOf(Math.round(d))}${Number.isInteger(count) && count > 0 ? ` · ${num(count)} صفحة` : ""}`,
      ...pages,
      where,
      device,
    ].join("\n");
    return { text, kind: "leave" };
  }
  if (body.e === "message") {
    const m = clean(body.m, 1000);
    if (!m) return null;
    const n = clean(body.n, 80);
    const c = clean(body.c, 120);
    const text = [
      "💬 رسالة من صفحة التواصل",
      n ? `👤 ${n}` : null,
      c ? `📞 ${c}` : null,
      "",
      m,
      "",
      where,
      device,
    ]
      .filter((x) => x !== null)
      .join("\n");
    return { text, kind: "message" };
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
    const text = [what, `سورة ${surah} — ${rec.reciterAr}`, where, device].join("\n");
    return { text, kind: body.e === "play" ? "play" : "download", label: `${surah} — ${rec.reciterAr}` };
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
  if (!allowed(ip)) return request.url.endsWith("?form") ? new Response(null, { status: 429 }) : noContent();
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
  const event = await eventFor(body, request, env);
  if (!event) return noContent();
  if (env.NOTIFY_HUB) {
    const hub = env.NOTIFY_HUB.get(env.NOTIFY_HUB.idFromName("hub"));
    return deliver(event, ctx, () =>
      hub.fetch("https://hub/event", { method: "POST", body: JSON.stringify(event) }),
    );
  }
  return deliver(event, ctx, () =>
    upstream(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: env.TELEGRAM_CHAT_ID,
        text: event.text,
        disable_web_page_preview: true,
      }),
    }),
  );
}

/** Visits and the like are sent after the answer; a contact message is waited for (204 or 502). */
async function deliver(event: HubEvent, ctx: Ctx, send: () => Promise<Response>): Promise<Response> {
  const sent = send()
    .then((r) => {
      if (!r.ok) console.error(JSON.stringify({ level: "error", route: "notify", status: r.status }));
      return r.ok;
    })
    .catch((err: unknown) => {
      console.error(JSON.stringify({ level: "error", route: "notify", error: String(err) }));
      return false;
    });
  if (event.kind !== "message") {
    ctx.waitUntil(sent);
    return noContent();
  }
  return (await sent) ? noContent() : new Response(null, { status: 502 });
}
