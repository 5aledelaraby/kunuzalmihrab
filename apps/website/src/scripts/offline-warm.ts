/**
 * Makes the site and the whole Quran open without internet: the pages and files listed in
 * /offline-manifest.json are saved into the same caches the service worker (public/sw.js) reads.
 * Already-saved files are skipped, so an interrupted run simply continues on the next visit.
 *
 * It is about 7 MB, so it starts from the second page a visitor opens, or at once in the installed
 * app: someone who came from a search for one page does not pay for the whole site. It saves one file at a
 * time, only when the phone has nothing else to do.
 *
 * Also shows a short notice while the visitor is offline.
 */
export {};

const PAGES = "kunuz-v2-pages"; // keep in step with public/sw.js
const STATIC = "kunuz-v2-static";
const DONE_KEY = "kunuz:v1:offline-ready";
const SEEN_KEY = "kunuz:v1:opened"; // set once a visitor has opened a page
const MATCH = { ignoreSearch: true, ignoreVary: true };

interface Manifest {
  version: string;
  assets: string[];
  pages: Record<string, string[]>;
}

const ar = () => document.documentElement.lang === "ar";
let running = false;

const stored = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const store = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // not remembered
  }
};

const installed = () =>
  matchMedia("(display-mode: standalone)").matches ||
  matchMedia("(display-mode: fullscreen)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** Resolves when the browser has a free moment (or after a second, where it cannot tell). */
const idle = (timeout: number) =>
  new Promise<void>((resolve) => {
    if ("requestIdleCallback" in window) requestIdleCallback(() => resolve(), { timeout });
    else setTimeout(resolve, 150);
  });

/**
 * Runs once the visitor has touched the page. Browsers measure how long a page takes to show its
 * largest text until the first touch, and a message that appeared on its own a minute later was
 * being counted as that text.
 */
function afterFirstTouch(run: () => void) {
  if (navigator.userActivation?.hasBeenActive) return run();
  const events = ["pointerdown", "keydown", "scroll"] as const;
  const go = () => {
    for (const e of events) removeEventListener(e, go);
    run();
  };
  for (const e of events) addEventListener(e, go, { passive: true });
}

function toast(text: string, ms = 5000) {
  const el = document.createElement("div");
  el.className = "site-toast";
  el.setAttribute("role", "status");
  el.textContent = text;
  document.body.append(el);
  setTimeout(() => el.remove(), ms);
}

async function save(cacheName: string, path: string): Promise<boolean> {
  const cache = await caches.open(cacheName);
  if (await cache.match(path, MATCH)) return true;
  try {
    const res = await fetch(path, { credentials: "same-origin", priority: "low" } as RequestInit);
    if (!res.ok || res.redirected) return false;
    await cache.put(path, res);
    return true;
  } catch {
    return false;
  }
}

async function warm() {
  if (running || !navigator.onLine || typeof caches === "undefined") return;
  if (!("serviceWorker" in navigator) || !navigator.serviceWorker.controller) return;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } })
    .connection;
  if (conn?.saveData || /2g/.test(conn?.effectiveType ?? "")) return;
  running = true;
  try {
    const m = (await fetch("/offline-manifest.json", { cache: "no-store" }).then((r) =>
      r.json(),
    )) as Manifest;
    const done = stored(DONE_KEY);
    if (done === m.version) return;
    const lang = ar() ? "ar" : "en";
    const jobs: [string, string][] = [
      ...m.assets.map((a): [string, string] => [STATIC, a]),
      ...(m.pages[lang] ?? []).map((p): [string, string] => [PAGES, p]),
    ];
    let failed = 0;
    let i = 0;
    while (i < jobs.length) {
      if (!navigator.onLine) throw new Error("offline");
      const [c, p] = jobs[i++]!;
      await idle(1000);
      if (!(await save(c, p))) failed++;
    }
    if (failed === 0) {
      const first = done === null;
      store(DONE_KEY, m.version);
      if (first)
        afterFirstTouch(() =>
          toast(
            ar()
              ? "القرآن الكريم وصفحات الموقع الرئيسية متاحة الآن دون إنترنت."
              : "The Holy Quran and the main pages are now available offline.",
          ),
        );
    }
  } catch (err) {
    console.warn("[kunuz-al-mihrab] offline saving paused", err);
  } finally {
    running = false;
  }
}

function start() {
  // The pages saved for offline use are the Arabic and English ones.
  const lang = document.documentElement.lang;
  if (lang !== "ar" && lang !== "en") return;
  if (!installed() && !returning) return;
  void idle(8000).then(warm);
}

/** True from the second page on: one opened in an earlier visit, or another one in this visit. */
let returning = stored(SEEN_KEY) !== null;
let opened = 0;
function pageOpened() {
  store(SEEN_KEY, "1");
  if (++opened > 1) returning = true;
  start();
}
document.addEventListener("astro:page-load", pageOpened);
navigator.serviceWorker?.addEventListener("controllerchange", start);
addEventListener("online", start);

// A quiet notice while offline.
function connectionNotice() {
  document.querySelector(".offline-bar")?.remove();
  if (navigator.onLine) return;
  const bar = document.createElement("div");
  bar.className = "offline-bar";
  bar.setAttribute("role", "status");
  bar.textContent = ar()
    ? "أنت تتصفّح دون اتصال — تُعرض النسخة المحفوظة على جهازك."
    : "You're offline — showing the copy saved on this device.";
  document.body.prepend(bar);
}
addEventListener("online", connectionNotice);
addEventListener("offline", connectionNotice);
document.addEventListener("astro:page-load", connectionNotice);
