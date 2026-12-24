/* global self, caches, fetch, URL, Request, Response, setTimeout */
// Kunuz Al Mihrab web app: makes the site installable and readable offline.
// - Pages: network first, but a saved copy is shown after a short wait on a slow or broken
//   connection (and updated in the background). The whole Quran and the main pages are saved in
//   the background by src/scripts/offline-warm.ts (list: /offline-manifest.json).
// - Built files (/_astro/, fonts, icons): saved on first use; their names change with each build.
// - The API (/v1/) and streamed audio are never cached here.
// - Surahs the listener downloaded (/offline-audio/…) are kept in the "kunuz-audio" cache by the
//   page (src/lib/offline-audio.ts) and played from there, with byte ranges, also offline.
// Bump VERSION to drop every saved copy on the next visit.

const VERSION = "kunuz-v2"; // cache names; keep in step with src/scripts/offline-warm.ts
const PAGES = `${VERSION}-pages`;
const STATIC = `${VERSION}-static`;
const AUDIO = "kunuz-audio"; // survives VERSION changes: downloads are the listener's
const BOOKS = "kunuz-books"; // the same for books the reader saved
const START = ["/ar", "/en", "/manifest.webmanifest", "/favicon.svg", "/icon-192.png"];
const SLOW_MS = 2000; // how long to wait for the network before showing a saved page
const MATCH = { ignoreSearch: true, ignoreVary: true };

/** Pages are addresses without a file extension, outside the API and audio routes. */
const isPage = (path) =>
  !/\.[a-z0-9]{2,12}$/i.test(path) &&
  !/^\/(?:v1|t|qf|audio-timing|offline-audio)(?:\/|$)/.test(path) &&
  path !== "/sw.js";

function offlinePage(path) {
  const en = path.startsWith("/en");
  const body = en
    ? {
        dir: "ltr",
        lang: "en",
        title: "You're offline",
        text: "This page hasn't been saved on this device yet. The Holy Quran and the main pages are available offline.",
        quran: "Open the Holy Quran",
        home: "Home",
        l: "en",
      }
    : {
        dir: "rtl",
        lang: "ar",
        title: "لا يوجد اتصال بالإنترنت",
        text: "هذه الصفحة غير محفوظة على جهازك بعد. القرآن الكريم والصفحات الرئيسية متاحة دون اتصال.",
        quran: "افتح القرآن الكريم",
        home: "الرئيسية",
        l: "ar",
      };
  const html = `<!doctype html><html lang="${body.lang}" dir="${body.dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${body.title}</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f6f1e7;color:#1d2a24;font-family:system-ui,"Segoe UI",Tahoma,sans-serif}main{max-width:28rem;padding:2rem;text-align:center}h1{color:#0f3d2e;font-size:1.5rem}p{line-height:1.8;color:#4a564f}a{display:inline-block;margin:.4rem;padding:.7rem 1.3rem;border-radius:999px;background:#12705a;color:#fff;text-decoration:none;font-weight:600}a.alt{background:transparent;color:#12705a;border:1px solid #12705a}</style></head><body><main><h1>${body.title}</h1><p>${body.text}</p><a href="/${body.l}/quran">${body.quran}</a><a class="alt" href="/${body.l}">${body.home}</a></main></body></html>`;
  return new Response(html, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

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
    const moved = fresh?.redirected || fresh?.type === "opaqueredirect";
    if (fresh && (fresh.ok || fresh.status === 404 || moved)) return fresh;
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

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== AUDIO && k !== BOOKS && !k.startsWith(VERSION))
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.registration.navigationPreload?.enable())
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

  if (req.mode === "navigate" || isPage(url.pathname)) {
    event.respondWith(page(event, url));
    return;
  }

  if (isStatic(url.pathname)) {
    const load = () =>
      fetch(req).then((res) => {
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
