/* global self, caches, fetch, URL, Request, Response, setTimeout, MessageChannel, console */
// Kunuz Al Mihrab web app: makes the site installable and readable offline.
// - Pages: network first, but a saved copy is shown after a short wait on a slow or broken
//   connection (and updated in the background). The whole Quran and the main pages are saved in
//   the background by src/scripts/offline-warm.ts (list: /offline-manifest.json).
// - Built files (/_astro/, fonts, icons): saved on first use; their names change with each build.
// - The API (/v1/) and streamed audio are never cached here.
// - Surahs the listener downloaded (/offline-audio/…) are kept in the "kunuz-audio" cache by the
//   page (src/lib/offline-audio.ts) and played from there, with byte ranges, also offline.
// - The reminder before Fajr is at the end of this file.
// Bump VERSION to drop every saved copy on the next visit.

const VERSION = "kunuz-v2"; // cache names; keep in step with src/scripts/offline-warm.ts
const PAGES = `${VERSION}-pages`;
const STATIC = `${VERSION}-static`;
const AUDIO = "kunuz-audio"; // survives VERSION changes: downloads are the listener's
const BOOKS = "kunuz-books"; // the same for books the reader saved
const PUSH = "kunuz-push"; // the times of the reminder before Fajr (src/lib/fajr-reminder.ts)
const START = ["/ar", "/en", "/manifest.webmanifest", "/favicon.svg", "/icon-192.png"];
const SLOW_MS = 2000; // how long to wait for the network before showing a saved page
const MATCH = { ignoreSearch: true, ignoreVary: true };

/** The page shown for an address that is not saved, in the site's languages: title, text, two buttons. */
const WORDS = {
  ar: [
    "لا يوجد اتصال بالإنترنت",
    "هذه الصفحة غير محفوظة على جهازك بعد. القرآن الكريم والصفحات الرئيسية متاحة دون اتصال.",
    "افتح القرآن الكريم",
    "الرئيسية",
  ],
  en: [
    "You're offline",
    "This page hasn't been saved on this device yet. The Holy Quran and the main pages are available offline.",
    "Open the Holy Quran",
    "Home",
  ],
  fr: [
    "Vous êtes hors ligne",
    "Cette page n’est pas encore enregistrée sur cet appareil. Le Saint Coran et les pages principales sont disponibles hors ligne.",
    "Ouvrir le Saint Coran",
    "Accueil",
  ],
  es: [
    "Sin conexión",
    "Esta página aún no está guardada en este dispositivo. El Sagrado Corán y las páginas principales están disponibles sin conexión.",
    "Abrir el Sagrado Corán",
    "Inicio",
  ],
  id: [
    "Anda sedang offline",
    "Halaman ini belum tersimpan di perangkat ini. Al-Qur'an dan halaman utama tersedia tanpa internet.",
    "Buka Al-Qur'an",
    "Beranda",
  ],
  tr: [
    "Çevrimdışısınız",
    "Bu sayfa henüz bu cihaza kaydedilmedi. Kur'an-ı Kerim ve ana sayfalar çevrimdışı kullanılabilir.",
    "Kur'an-ı Kerim'i aç",
    "Ana sayfa",
  ],
  ur: [
    "انٹرنیٹ دستیاب نہیں",
    "یہ صفحہ ابھی اس آلے پر محفوظ نہیں ہوا۔ قرآن کریم اور مرکزی صفحات انٹرنیٹ کے بغیر دستیاب ہیں۔",
    "قرآن کریم کھولیں",
    "ہوم",
  ],
  bn: [
    "আপনি অফলাইনে আছেন",
    "এই পাতাটি এখনো এই ডিভাইসে সংরক্ষিত হয়নি। পবিত্র কুরআন ও প্রধান পাতাগুলো ইন্টারনেট ছাড়াই পড়া যায়।",
    "পবিত্র কুরআন খুলুন",
    "হোম",
  ],
  fa: [
    "اتصال اینترنت برقرار نیست",
    "این صفحه هنوز روی این دستگاه ذخیره نشده است. قرآن کریم و صفحه‌های اصلی بدون اینترنت در دسترس‌اند.",
    "باز کردن قرآن کریم",
    "خانه",
  ],
  ms: [
    "Anda di luar talian",
    "Halaman ini belum disimpan pada peranti ini. Al-Quran dan halaman utama tersedia tanpa internet.",
    "Buka Al-Quran",
    "Laman utama",
  ],
  ru: [
    "Нет подключения к интернету",
    "Эта страница ещё не сохранена на этом устройстве. Священный Коран и основные страницы доступны без интернета.",
    "Открыть Священный Коран",
    "Главная",
  ],
  zh: ["您已离线", "此页面尚未保存到本设备。《古兰经》和主要页面可以离线使用。", "打开《古兰经》", "首页"],
  pt: [
    "Você está sem conexão",
    "Esta página ainda não foi salva neste aparelho. O Alcorão Sagrado e as páginas principais estão disponíveis sem internet.",
    "Abrir o Alcorão Sagrado",
    "Início",
  ],
  it: [
    "Sei offline",
    "Questa pagina non è ancora salvata su questo dispositivo. Il Sacro Corano e le pagine principali sono disponibili offline.",
    "Apri il Sacro Corano",
    "Home",
  ],
  nl: [
    "Je bent offline",
    "Deze pagina is nog niet op dit apparaat bewaard. De Heilige Koran en de hoofdpagina's zijn offline beschikbaar.",
    "Open de Heilige Koran",
    "Home",
  ],
  sq: [
    "Jeni jashtë linje",
    "Kjo faqe nuk është ruajtur ende në këtë pajisje. Kurani i Shenjtë dhe faqet kryesore janë të disponueshme pa internet.",
    "Hap Kuranin e Shenjtë",
    "Kreu",
  ],
  th: [
    "คุณกำลังออฟไลน์",
    "หน้านี้ยังไม่ได้บันทึกไว้ในอุปกรณ์นี้ อัลกุรอานและหน้าหลักต่าง ๆ ใช้งานได้แบบออฟไลน์",
    "เปิดอัลกุรอาน",
    "หน้าแรก",
  ],
  sw: [
    "Huna intaneti",
    "Ukurasa huu bado haujahifadhiwa kwenye kifaa hiki. Qurani Tukufu na kurasa kuu zinapatikana bila intaneti.",
    "Fungua Qurani Tukufu",
    "Mwanzo",
  ],
  vi: [
    "Bạn đang ngoại tuyến",
    "Trang này chưa được lưu trên thiết bị này. Kinh Qur'an và các trang chính dùng được khi không có mạng.",
    "Mở Kinh Qur'an",
    "Trang chủ",
  ],
};
const RTL = ["ar", "fa", "ur"];
const languageOf = (path) => path.split("/")[1] || "ar";

/**
 * The site's pages: "/" and every address under a language, without a file extension. The server's own
 * answers (who is signed in, their notes and bookmarks, the visitor's place) are not pages: they are
 * never saved, and a saved copy never stands in for them.
 */
const isPage = (path) => Object.hasOwn(WORDS, languageOf(path)) && !/\.[a-z0-9]{2,12}$/i.test(path);

function offlinePage(path) {
  const l = Object.hasOwn(WORDS, languageOf(path)) ? languageOf(path) : "ar";
  const [title, text, quran, home] = WORDS[l];
  const html = `<!doctype html><html lang="${l}" dir="${RTL.includes(l) ? "rtl" : "ltr"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f6f1e7;color:#1d2a24;font-family:system-ui,"Segoe UI",Tahoma,sans-serif}main{max-width:28rem;padding:2rem;text-align:center}h1{color:#0f3d2e;font-size:1.5rem}p{line-height:1.8;color:#4a564f}a{display:inline-block;margin:.4rem;padding:.7rem 1.3rem;border-radius:999px;background:#12705a;color:#fff;text-decoration:none;font-weight:600}a.alt{background:transparent;color:#12705a;border:1px solid #12705a}</style></head><body><main><h1>${title}</h1><p>${text}</p><a href="/${l}/quran">${quran}</a><a class="alt" href="/${l}">${home}</a></main></body></html>`;
  return new Response(html, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

/**
 * True when the styles and scripts a saved page asks for are saved too. Their names change with each
 * release and the old files leave the site: without them the page would come up bare.
 */
async function isWhole(saved) {
  const html = await saved.clone().text();
  const files = new Set([...html.matchAll(/(?:href|src)="(\/_astro\/[^"]+\.(?:css|js))"/g)].map((m) => m[1]));
  const found = await Promise.all([...files].map((f) => caches.match(f, MATCH)));
  return found.every(Boolean);
}

const isAnswer = (res) =>
  Boolean(res) && (res.ok || res.status === 404 || res.redirected || res.type === "opaqueredirect");

/** Network first with a time limit when a saved copy exists; saved copy or offline page otherwise. */
async function page(event, url) {
  const req = event.request;
  const key = new Request(url.origin + (url.pathname === "/" ? "/ar" : url.pathname.replace(/\/$/, "")));
  const saved = await caches.match(key, MATCH);
  // The browser asks for the page while this file is still starting (see "activate"); on a slow phone
  // that start alone can take a few hundred milliseconds.
  const early = Promise.resolve(event.preloadResponse).catch(() => undefined);
  const network = early
    .then((res) => res ?? fetch(req))
    .then((res) => {
      if (res.ok && !res.redirected) {
        const copy = res.clone();
        caches.open(PAGES).then((c) => c.put(key, copy));
      }
      return res;
    });
  event.waitUntil(network.catch(() => {})); // keeps updating the saved copy after the answer
  if (saved) {
    const slow = new Promise((resolve) => setTimeout(() => resolve(null), SLOW_MS));
    const fresh = await Promise.race([network.catch(() => null), slow]);
    if (isAnswer(fresh)) return fresh;
    if (!fresh && !(await isWhole(saved))) {
      const late = await network.catch(() => null);
      if (isAnswer(late)) return late;
    }
    return saved;
  }
  try {
    return await network;
  } catch {
    return offlinePage(url.pathname);
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(PAGES)
      .then((c) => c.addAll(START))
      .then(() => self.skipWaiting()),
  );
});

/** Earlier versions of this file saved the server's own answers among the pages: remove them. */
async function dropStrays() {
  const pages = await caches.open(PAGES);
  for (const req of await pages.keys()) {
    const { pathname } = new URL(req.url);
    if (!isPage(pathname) && !/\.[a-z0-9]{2,12}$/i.test(pathname)) await pages.delete(req);
  }
}

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== AUDIO && k !== BOOKS && k !== PUSH && !k.startsWith(VERSION))
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.registration.navigationPreload?.enable())
      .then(dropStrays)
      .then(() => self.clients.claim()),
  );
});

/** Answer a byte-range request (how audio elements read files) from a saved file. */
async function partial(saved, range) {
  const blob = await saved.blob();
  const size = blob.size;
  const m = range && /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (!m || (m[1] === "" && m[2] === "")) {
    return new Response(blob, {
      status: 200,
      headers: { "content-type": "audio/mpeg", "content-length": String(size), "accept-ranges": "bytes" },
    });
  }
  const start = m[1] === "" ? Math.max(0, size - Number(m[2])) : Number(m[1]);
  const end = m[1] === "" || m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  if (start >= size || start > end) {
    return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
  }
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: {
      "content-type": "audio/mpeg",
      "content-length": String(end - start + 1),
      "content-range": `bytes ${start}-${end}/${size}`,
      "accept-ranges": "bytes",
    },
  });
}

const isStatic = (path) =>
  path.startsWith("/_astro/") ||
  path.startsWith("/brand/") ||
  /\.(?:woff2?|png|webp|svg|ico|webmanifest)$/.test(path);

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/v1" || url.pathname.startsWith("/v1/")) return;

  if (url.pathname.startsWith("/offline-audio/")) {
    event.respondWith(
      caches
        .open(AUDIO)
        .then((c) => c.match(url.pathname))
        .then((saved) => (saved ? partial(saved, req.headers.get("range")) : fetch(req))),
    );
    return;
  }

  // Quran Foundation content (tafsir, translations, word by word): it does not change, so a saved
  // answer is shown at once (and works offline); the exact address, query included, is the key.
  if (url.pathname.startsWith("/qf/") && !url.pathname.startsWith("/qf/verses/random")) {
    event.respondWith(
      caches.open(STATIC).then(async (c) => {
        const saved = await c.match(req);
        if (saved) return saved;
        const res = await fetch(req);
        if (res.ok) c.put(req, res.clone());
        return res;
      }),
    );
    return;
  }

  // Small data files (the audio catalogue): fresh when online, the saved copy when offline. Book files
  // are saved only when the reader asks for the book.
  if (url.pathname.startsWith("/data/")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && !url.pathname.startsWith("/data/books/")) {
            const copy = res.clone();
            caches.open(PAGES).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req, MATCH).then((saved) => saved ?? Response.error())),
    );
    return;
  }

  // Ayah timing (follow-along and memorization): fresh when online, the saved copy when offline.
  if (url.pathname.startsWith("/audio-timing/")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(STATIC).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req, MATCH).then((saved) => saved ?? Response.error())),
    );
    return;
  }

  if (isPage(url.pathname)) {
    event.respondWith(page(event, url));
    return;
  }

  // Signing in and back. The browser has already asked (see "activate"), and a sign-in answer can be
  // used once, so that request is the one that counts.
  if (req.mode === "navigate") {
    event.respondWith(
      Promise.resolve(event.preloadResponse)
        .catch(() => undefined)
        .then((res) => res ?? fetch(req))
        .catch(() => offlinePage(url.pathname)),
    );
    return;
  }

  if (isStatic(url.pathname)) {
    // A page opened while a new version is going up can ask for a file that has not arrived yet, and the
    // browser keeps that "not found" for a year: ask again past it.
    const get = () =>
      fetch(req).then((res) =>
        res.status === 404 && url.pathname.startsWith("/_astro/") ? fetch(req.url, { cache: "reload" }) : res,
      );
    const load = () =>
      get().then((res) => {
        if (res.ok) {
          const copy = res.clone();
          event.waitUntil(caches.open(STATIC).then((c) => c.put(req, copy)));
        }
        return res;
      });
    event.respondWith(
      caches.match(req, MATCH).then((saved) => {
        if (!saved) return load();
        // Built files never change under the same name. Pictures can: show the saved one now and
        // have the new one ready for the next page.
        if (!url.pathname.startsWith("/_astro/")) event.waitUntil(load().catch(() => {}));
        return saved;
      }),
    );
  }
});

// ---- The reminder before Fajr (src/lib/fajr-reminder.ts, apps/api/src/push-hub.ts) ----

const STATE = "/push/state.json";
const LEAD = 15; // minutes before the adhan
const MINUTE = 60000;
const FEW = 15 * 1440; // the server is told the next weeks when it knows fewer minutes than this
const AHEAD = 45; // reminders in one go

const reminderState = () =>
  caches
    .open(PUSH)
    .then((c) => c.match(STATE))
    .then((saved) => (saved ? saved.json() : null))
    .catch(() => null);

/** Two clocks that show the same now: a new name for the same zone is no journey. */
function travelled(zone) {
  const clock = (timeZone) =>
    new Intl.DateTimeFormat("en", {
      timeZone,
      weekday: "short",
      hour: "numeric",
      minute: "numeric",
    }).format();
  try {
    return clock(zone) !== clock(undefined);
  } catch {
    return false;
  }
}

/** The line under the title: when the adhan is, and where. Only this device knows both. */
function reminderBody(state) {
  if (!state) return "";
  if (travelled(state.zone)) return state.words.moved;
  const now = Date.now() / MINUTE;
  const adhan = state.times.find((t) => t > now - 60);
  if (!adhan) return "";
  const time = new Intl.DateTimeFormat(state.lang === "ar" ? "ar-EG" : state.lang, {
    hour: "numeric",
    minute: "2-digit",
  }).format(adhan * MINUTE);
  return [state.words.at.replace("{time}", time), state.place].filter(Boolean).join(" · ");
}

/** Tells the server the next weeks. `was` is the address this browser had before. */
async function sendTimes(state, sub, was) {
  const now = Date.now() / MINUTE;
  const times = state.times
    .map((t) => t - LEAD)
    .filter((t) => t > now)
    .slice(0, AHEAD);
  if (!times.length) return;
  const { endpoint, keys } = sub.toJSON();
  const res = await fetch("/push/subscription", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ endpoint, p256dh: keys.p256dh, auth: keys.auth, lang: state.lang, times, was }),
  });
  if (!res.ok) return;
  const next = { ...state, sent: times[times.length - 1] + LEAD };
  const cache = await caches.open(PUSH);
  await cache.put(
    STATE,
    new Response(JSON.stringify(next), { headers: { "content-type": "application/json" } }),
  );
}

async function onPush(event) {
  // Safari reads the message itself and hands over the notification it would show; the others give the text.
  let note = event.notification;
  if (!note) {
    try {
      note = event.data.json().notification;
    } catch {
      return; // not one of ours
    }
  }
  const state = await reminderState();
  const body = (note.tag === "fajr" && reminderBody(state)) || note.body || "";
  await self.registration.showNotification(note.title, {
    body,
    lang: note.lang,
    dir: note.dir,
    tag: note.tag,
    icon: "/icon-192.png",
    badge: "/badge-96.png",
    data: { url: note.navigate },
  });
  if (note.tag !== "fajr" || !state || state.sent - Date.now() / MINUTE > FEW) return;
  const sub = await self.registration.pushManager.getSubscription();
  if (sub) await sendTimes(state, sub);
}
self.addEventListener("push", (event) => {
  event.waitUntil(onPush(event).catch((err) => console.warn("[kunuz-al-mihrab] notification", err)));
});

/** The browser gave this device a new address. */
async function onNewAddress(event) {
  const state = await reminderState();
  if (!state) return;
  const old = event.oldSubscription;
  const key = old?.options?.applicationServerKey;
  const sub =
    event.newSubscription ??
    (await self.registration.pushManager.getSubscription()) ??
    (key
      ? await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
      : null);
  if (sub) await sendTimes(state, sub, old?.endpoint);
}
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(onNewAddress(event).catch((err) => console.warn("[kunuz-al-mihrab] notification", err)));
});

/** The open page answers whether it goes to the address itself. */
function askPage(client, path) {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => resolve(true);
    setTimeout(() => resolve(false), 2000);
    client.postMessage({ kunuzOpen: path }, [port2]);
  });
}
/** Pressed: the page that is open goes there by itself, so the recitation plays on; else a new one opens. */
async function onPressed(url) {
  const { pathname, search, hash } = new URL(url, self.location.origin);
  const path = pathname + search + hash;
  const open = await self.clients.matchAll({ type: "window" });
  const page = open.find((c) => c.focused) ?? open.find((c) => c.visibilityState === "visible") ?? open[0];
  if (page) {
    const shown = await page.focus().catch(() => page);
    if (await askPage(shown, path)) return;
  }
  await self.clients.openWindow(self.location.origin + path);
}
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(onPressed(event.notification.data?.url ?? "/"));
});
