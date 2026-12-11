/**
 * Makes the site and the whole Quran open without internet: after a page has loaded and the
 * browser is idle, the pages and files listed in /offline-manifest.json are saved, a few at a time,
 * into the same caches the service worker (public/sw.js) reads. Already-saved files are skipped,
 * so an interrupted run simply continues on the next visit. Also shows a short notice while the
 * visitor is offline.
 */
export {};

const PAGES = "kunuz-v2-pages"; // keep in step with public/sw.js
const STATIC = "kunuz-v2-static";
const DONE_KEY = "kunuz:v1:offline-ready";
const MATCH = { ignoreSearch: true, ignoreVary: true };

interface Manifest {
  version: string;
  assets: string[];
  pages: Record<string, string[]>;
}

const ar = () => document.documentElement.lang === "ar";
let running = false;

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
    const res = await fetch(path, { credentials: "same-origin" });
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
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return;
  running = true;
  try {
    const m = (await fetch("/offline-manifest.json", { cache: "no-store" }).then((r) =>
      r.json(),
    )) as Manifest;
    let done: string | null = null;
    try {
      done = localStorage.getItem(DONE_KEY);
    } catch {
      // not remembered
    }
    if (done === m.version) return;
    const lang = ar() ? "ar" : "en";
    const jobs: [string, string][] = [
      ...m.assets.map((a): [string, string] => [STATIC, a]),
      ...(m.pages[lang] ?? []).map((p): [string, string] => [PAGES, p]),
    ];
    let failed = 0;
    let i = 0;
    const worker = async () => {
      while (i < jobs.length) {
        if (!navigator.onLine) throw new Error("offline");
        const [c, p] = jobs[i++]!;
        if (!(await save(c, p))) failed++;
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    if (failed === 0) {
      const first = done === null;
      try {
        localStorage.setItem(DONE_KEY, m.version);
      } catch {
        // not remembered
      }
      if (first)
        toast(
          ar()
            ? "القرآن الكريم وصفحات الموقع الرئيسية متاحة الآن دون إنترنت."
            : "The Holy Quran and the main pages are now available offline.",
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
  const idle = (
    window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void }
  ).requestIdleCallback;
  const go = () => void warm();
  if (idle) idle(go, { timeout: 8000 });
  else setTimeout(go, 3000);
}

if (document.readyState === "complete") start();
else addEventListener("load", start, { once: true });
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
