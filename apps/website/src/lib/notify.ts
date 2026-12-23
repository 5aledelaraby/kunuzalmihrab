/**
 * Tells the site (POST /t) about visits, surahs played or downloaded, and how long a visit lasted,
 * for the owner's Telegram notifications. Only on the public site. A visitor is recognised as
 * returning by a small note kept in their own browser (visit count and first-visit date); no
 * identifier is sent (see apps/api/src/notify.ts).
 */
type Event =
  | {
      e: "visit";
      p: string;
      r: string;
      n: number;
      f: number;
      sc: string;
      lg: string;
      m?: string;
      pv?: string;
      tz?: string;
      /** The landing URL's query string, only when it carries campaign tags. */
      u?: string;
      app?: 1;
    }
  | { e: "play" | "download"; s: number; rid: number }
  | { e: "leave"; d: number; c: number; pg: string[] };

const PUBLIC_HOST = "kunuzalmihrab.com";
const VISITOR = "kunuz:v1:visitor";
const SESSION = "kunuz:session";
const sent = new Set<string>();

const live = () =>
  typeof location !== "undefined" && location.hostname === PUBLIC_HOST && !navigator.webdriver;

export function notify(event: Event): void {
  if (!live()) return;
  const key = JSON.stringify(event);
  if ((event.e === "play" || event.e === "download") && sent.has(key)) return; // once per surah per page
  sent.add(key);
  try {
    const body = new Blob([key], { type: "text/plain" });
    if (!navigator.sendBeacon?.("/t", body)) void fetch("/t", { method: "POST", body, keepalive: true });
  } catch {
    // notifications are best-effort
  }
}

interface Visitor {
  first: number;
  visits: number;
}
interface Session {
  start: number;
  pages: string[];
  count: number;
  sentAt: number; // seconds of the last summary sent
  sentCount: number;
}

function readJson<T>(store: Storage, key: string): T | null {
  try {
    return JSON.parse(store.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}
function writeJson(store: Storage, key: string, v: unknown) {
  try {
    store.setItem(key, JSON.stringify(v));
  } catch {
    // not remembered
  }
}

/** Device model and OS version where the browser offers them (Chrome on Android). */
async function hints(): Promise<{ m?: string; pv?: string }> {
  const uad = (
    navigator as Navigator & {
      userAgentData?: {
        getHighEntropyValues(h: string[]): Promise<{ model?: string; platformVersion?: string }>;
      };
    }
  ).userAgentData;
  if (!uad) return {};
  try {
    const v = await Promise.race([
      uad.getHighEntropyValues(["model", "platformVersion"]),
      new Promise<null>((r) => setTimeout(() => r(null), 400)),
    ]);
    return v
      ? { m: v.model?.slice(0, 40) || undefined, pv: v.platformVersion?.slice(0, 20) || undefined }
      : {};
  } catch {
    return {};
  }
}

/** One visit message per browser session, for the first page opened; then a short summary on leaving. */
export function notifyVisit(): void {
  if (!live()) return;
  let session = readJson<Session>(sessionStorage, SESSION);
  const path = location.pathname;
  if (!session) {
    const now = Date.now();
    const v = readJson<Visitor>(localStorage, VISITOR) ?? { first: now, visits: 0 };
    v.visits += 1;
    writeJson(localStorage, VISITOR, v);
    session = { start: now, pages: [], count: 0, sentAt: 0, sentCount: 0 };
    writeJson(sessionStorage, SESSION, session);
    const standalone =
      matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    void hints().then((h) =>
      notify({
        e: "visit",
        p: path,
        r: document.referrer,
        n: v.visits,
        f: Math.floor((now - v.first) / 86_400_000),
        sc: `${screen.width}x${screen.height}@${Math.round(devicePixelRatio * 10) / 10}`,
        lg: navigator.language.slice(0, 20),
        tz: new Date().toLocaleTimeString("en", { timeZoneName: "short" }).split(" ").pop(),
        ...(location.search.includes("utm_") ? { u: location.search.slice(0, 200) } : {}),
        ...h,
        ...(standalone ? { app: 1 as const } : {}),
      }),
    );
  }
  trackPages();
}

let tracking = false;
function trackPages() {
  if (tracking) return;
  tracking = true;
  const add = () => {
    const s = readJson<Session>(sessionStorage, SESSION);
    if (!s) return;
    s.count += 1;
    if (s.pages[s.pages.length - 1] !== location.pathname)
      s.pages = [...s.pages, location.pathname].slice(-30);
    writeJson(sessionStorage, SESSION, s);
  };
  add();
  document.addEventListener("astro:after-swap", add);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "hidden") return;
    const s = readJson<Session>(sessionStorage, SESSION);
    if (!s) return;
    const d = Math.round((Date.now() - s.start) / 1000);
    // A summary once the visit has lasted a little, then again only after real further use.
    if (d < 20 || (s.sentAt && (d - s.sentAt < 120 || s.count === s.sentCount))) return;
    s.sentAt = d;
    s.sentCount = s.count;
    writeJson(sessionStorage, SESSION, s);
    notify({ e: "leave", d, c: s.count, pg: s.pages.slice(-8) });
  });
}
