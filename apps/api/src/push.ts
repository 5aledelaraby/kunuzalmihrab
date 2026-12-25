/**
 * Notifications for visitors, the part that answers the browser:
 *   GET  /push/key           → the site's public key, which a browser needs to subscribe
 *   POST /push/subscription  → on, off or the next times (body: Ask in src/push-hub.ts)
 * Both go to the one instance that keeps the list and does the sending.
 */
import { parseAsk } from "./push-hub";

export interface PushEnv {
  NOTIFY_HUB?: DurableObjectNamespace;
  PUSH_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> };
}

/** The site's languages (LOCALES in @mihrab/i18n). */
const LANGS: ReadonlySet<string> = new Set(
  "ar bn en es fa fr id it ms nl pt ru sq sw th tr ur vi zh".split(" "),
);
const ORIGINS = new Set(["https://kunuzalmihrab.com", "http://localhost:4321", "http://localhost:8787"]);
const MAX_BODY = 4096;

const json = (body: unknown, status = 200, cache = "no-store") =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": cache },
  });

export const isPushRoute = (path: string) => path.startsWith("/push/");

const hub = (ns: DurableObjectNamespace) => ns.get(ns.idFromName("push"));

export async function handlePush(request: Request, env: PushEnv): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (!env.NOTIFY_HUB) return json({ error: "off" }, 503);
  if (pathname === "/push/key") {
    if (request.method !== "GET") return json({ error: "method not allowed" }, 405);
    const res = await hub(env.NOTIFY_HUB).fetch("https://hub/push/key");
    return json(await res.json(), res.status, "public, max-age=3600");
  }
  if (pathname !== "/push/subscription") return json({ error: "not found" }, 404);
  if (request.method !== "POST") return json({ error: "method not allowed" }, 405);
  if (!ORIGINS.has(request.headers.get("origin") ?? "")) return json({ error: "forbidden" }, 403);
  const ip = request.headers.get("cf-connecting-ip") ?? "anonymous";
  if (env.PUSH_LIMITER && !(await env.PUSH_LIMITER.limit({ key: ip })).success)
    return json({ error: "slow down" }, 429);
  const text = await request.text();
  if (text.length > MAX_BODY) return json({ error: "too large" }, 413);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json({ error: "bad request" }, 400);
  }
  const ask = parseAsk(body, LANGS);
  if (!ask) return json({ error: "bad request" }, 400);
  const res = await hub(env.NOTIFY_HUB).fetch("https://hub/push/save", {
    method: "POST",
    body: JSON.stringify(ask),
  });
  return json(await res.json(), res.status);
}

/** Every hour, with the site watch: the alarm is set again should the platform ever have dropped it. */
export async function wakePush(env: PushEnv): Promise<void> {
  if (env.NOTIFY_HUB) await hub(env.NOTIFY_HUB).fetch("https://hub/push/wake");
}
