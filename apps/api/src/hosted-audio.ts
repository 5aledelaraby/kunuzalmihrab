/**
 * Recitations the site hosts itself (public/audio/, listed in data/reciters/local.json), served
 * with byte ranges. Static assets answer a Range request with the whole file, and phones (Safari
 * above all) need 206 partial answers to play and seek a long surah, so this Worker cuts the part.
 */
const PATH = /^\/audio\/[a-z0-9-]{1,40}\/\d{3}\.mp3$/;

export const isHostedAudio = (pathname: string) => PATH.test(pathname);

interface Env {
  ASSETS: { fetch: (r: Request) => Promise<Response> };
}

/** The byte range asked for, or null for the whole file (an unreadable range is ignored). */
export function parseRange(
  header: string | null,
  size: number,
): { start: number; end: number } | "bad" | null {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (m[1] === "" && m[2] === "")) return null;
  let start: number;
  let end: number;
  if (m[1] === "") {
    const suffix = Number(m[2]);
    if (suffix === 0) return "bad";
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start >= size || start > end) return "bad";
  return { start, end };
}

export async function handleHostedAudio(request: Request, env: Env): Promise<Response> {
  const asset = await env.ASSETS.fetch(new Request(new URL(new URL(request.url).pathname, request.url)));
  if (!asset.ok) return asset;
  const headers = new Headers({
    "content-type": "audio/mpeg",
    "accept-ranges": "bytes",
    "cache-control": "public, max-age=2592000",
    "x-content-type-options": "nosniff",
  });
  const data = await asset.arrayBuffer();
  const size = data.byteLength;
  const range = parseRange(request.headers.get("range"), size);
  if (range === "bad") {
    headers.set("content-range", `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  if (!range) {
    headers.set("content-length", String(size));
    return new Response(request.method === "HEAD" ? null : data, { status: 200, headers });
  }
  headers.set("content-range", `bytes ${range.start}-${range.end}/${size}`);
  headers.set("content-length", String(range.end - range.start + 1));
  return new Response(request.method === "HEAD" ? null : data.slice(range.start, range.end + 1), {
    status: 206,
    headers,
  });
}
