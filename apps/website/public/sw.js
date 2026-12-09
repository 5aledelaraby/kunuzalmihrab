/* global self, caches, fetch, URL, Response */
// Kunuz Al Mihrab web app: makes the site installable and keeps pages you opened readable offline.
// - Pages: network first (always fresh when online), the saved copy when offline.
// - Built files (/_astro/, fonts, icons): saved on first use; their names change with each build.
// - The API (/v1/) and audio are never cached here.
// Bump VERSION to drop every saved copy on the next visit.

const VERSION = "kunuz-v1";
const PAGES = `${VERSION}-pages`;
const STATIC = `${VERSION}-static`;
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
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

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
