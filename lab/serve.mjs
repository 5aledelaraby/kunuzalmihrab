// Lab server: serves a built dist the way Cloudflare static assets do (HTTP/2, brotli, immutable _astro).
import http2 from "node:http2";
import { readFileSync, existsSync, statSync } from "node:fs";
import { join, extname, normalize } from "node:path";
import { brotliCompressSync, constants } from "node:zlib";
const [dist, port] = [process.argv[2], Number(process.argv[3] ?? 4443)];
const T = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".woff": "font/woff", ".webmanifest": "application/manifest+json", ".wasm": "application/wasm", ".xml": "application/xml", ".txt": "text/plain" };
const zip = new Set([".html", ".js", ".css", ".json", ".svg", ".webmanifest", ".xml", ".txt", ".wasm"]);
const cache = new Map();
function load(f) {
  let e = cache.get(f);
  if (!e) {
    const raw = readFileSync(f), x = extname(f);
    e = { type: T[x] ?? "application/octet-stream", br: zip.has(x), body: zip.has(x) ? brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }) : raw };
    cache.set(f, e);
  }
  return e;
}
const s = http2.createSecureServer({ key: readFileSync("lab/key.pem"), cert: readFileSync("lab/cert.pem"), allowHTTP1: true }, (req, res) => {
  const p = decodeURIComponent(new URL(req.url, "https://x").pathname);
  if (p === "/") { res.writeHead(301, { location: "/ar" }); return res.end(); }
  if (/^\/(v1|qf|t|geo|auth|qf-user|audio-timing|recite)(\/|$)/.test(p)) { res.writeHead(404, { "content-type": "application/json" }); return res.end("{}"); }
  const base = join(dist, normalize(p));
  const f = [base, `${base}.html`].find((x) => existsSync(x) && statSync(x).isFile());
  if (!f) { const e = load(join(dist, "404.html")); res.writeHead(404, { "content-type": e.type, "content-encoding": "br" }); return res.end(e.body); }
  const e = load(f);
  const h = { "content-type": e.type, "content-length": e.body.length, "cache-control": p.startsWith("/_astro/") ? "public, max-age=31536000, immutable" : "public, max-age=0, must-revalidate" };
  if (e.br) h["content-encoding"] = "br";
  res.writeHead(200, h);
  res.end(e.body);
});
s.listen(port, () => console.log("lab server", dist, port));
