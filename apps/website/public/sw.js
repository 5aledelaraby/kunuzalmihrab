/* global self, caches, fetch, URL, Response */
// Kunuz Al Mihrab web app: makes the site installable and keeps pages you opened readable offline.
// - Pages: network first (always fresh when online), the saved copy when offline.
// - Built files (/_astro/, fonts, icons): saved on first use; their names change with each build.
// - The API (/v1/) and streamed audio are never cached here.
// - Surahs the listener downloaded (/offline-audio/…) are kept in the "kunuz-audio" cache by the
//   page (src/lib/offline-audio.ts) and played from there, with byte ranges, also offline.
// Bump VERSION to drop every saved copy on the next visit.

const VERSION = "kunuz-v2";
const PAGES = `${VERSION}-pages`;
const STATIC = `${VERSION}-static`;
const AUDIO = "kunuz-audio"; // survives VERSION changes: downloads are the listener's
const START = ["/ar", "/en", "/manifest.webmanifest", "/favicon.svg", "/icon-192.png"];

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
        Promise.all(keys.filter((k) => k !== AUDIO && !k.startsWith(VERSION)).map((k) => caches.delete(k))),
      )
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
  /\.(?:woff2?|png|svg|ico|webmanifest)$/.test(path);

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

  // Small data files (the audio catalogue): fresh when online, the saved copy when offline.
  if (url.pathname.startsWith("/data/")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(PAGES).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((saved) => saved ?? Response.error())),
    );
    return;
  }

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && !res.redirected) {
            const copy = res.clone();
            caches.open(PAGES).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(async () => {
          const saved = await caches.match(req, { ignoreSearch: true });
          if (saved) return saved;
          const home = url.pathname.startsWith("/en") ? "/en" : "/ar";
          return (await caches.match(home)) ?? new Response("Offline", { status: 503 });
        }),
    );
    return;
  }

  if (isStatic(url.pathname)) {
    event.respondWith(
      caches.match(req).then(
        (saved) =>
          saved ??
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(STATIC).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
  }
});
