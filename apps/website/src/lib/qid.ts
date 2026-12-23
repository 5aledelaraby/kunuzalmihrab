/**
 * Quran ID in the browser: who is signed in, and calls to the signed-in user's Quran Foundation
 * data through our server (apps/api/src/quran-id.ts). The browser never sees a Quran Foundation
 * token: the server keeps them and the session cookie is HttpOnly.
 *
 * KEYS.qid holds a hint ({user, name}) so pages ask the server who is signed in only for
 * visitors who have signed in here; everyone else makes no request at all.
 */
import { KEYS, read, write } from "./storage";

export interface Me {
  enabled: boolean;
  signedIn: boolean;
  name?: string | null;
  /** A short, anonymous id of the account (to tell accounts apart on one device). */
  user?: string;
  /** The Quran Foundation scopes this sign-in was granted. */
  scopes?: string[];
}
export interface Hint {
  user: string;
  name: string | null;
}

export const hint = (): Hint | null => read<Hint | null>(KEYS.qid, null);

let asked: Promise<Me> | null = null;
/** Asks the server once per page; `fresh` asks again. */
export function me(fresh = false): Promise<Me> {
  if (!asked || fresh) {
    asked = fetch("/auth/quran/me", { credentials: "same-origin", cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<Me>) : ({ enabled: false, signedIn: false } as Me)))
      .catch((): Me => ({ enabled: false, signedIn: false }))
      .then((m: Me) => {
        if (m.signedIn && m.user) write(KEYS.qid, { user: m.user, name: m.name ?? null } satisfies Hint);
        else if (m.enabled && !m.signedIn && hint()) write(KEYS.qid, null);
        return m;
      });
  }
  return asked;
}

export function signIn(): void {
  const here = location.pathname + location.search.replace(/([?&])qid=[^&]*&?/, "$1").replace(/[?&]$/, "");
  location.href = `/auth/quran/login?next=${encodeURIComponent(here + location.hash)}`;
}

export async function signOut(): Promise<void> {
  await fetch("/auth/quran/logout", { method: "POST", credentials: "same-origin" }).catch(() => undefined);
  write(KEYS.qid, null);
  write(KEYS.qidSync, null);
  asked = Promise.resolve({ enabled: true, signedIn: false });
  window.dispatchEvent(new CustomEvent("kunuz:qid", { detail: { signedIn: false } }));
}

export class SignedOut extends Error {}

/** A call to the signed-in user's Quran Foundation data (path under /v1/…). */
export async function api<T>(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
  opts: { keepalive?: boolean } = {},
): Promise<{ status: number; data: T; mutationAt: number | null }> {
  const headers: Record<string, string> = { "x-kunuz-qid": "1" };
  try {
    headers["x-timezone"] = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    // the server takes UTC
  }
  if (body !== undefined) headers["content-type"] = "application/json";
  const r = await fetch(`/qf-user${path}`, {
    method,
    headers,
    credentials: "same-origin",
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    ...(opts.keepalive ? { keepalive: true } : {}),
  });
  if (r.status === 401) {
    write(KEYS.qid, null);
    window.dispatchEvent(new CustomEvent("kunuz:qid", { detail: { signedIn: false } }));
    throw new SignedOut();
  }
  const data = (await r.json().catch(() => ({}))) as T;
  const at = Number(r.headers.get("x-mutation-at"));
  return { status: r.status, data, mutationAt: Number.isFinite(at) && at > 0 ? at : null };
}

/** Whether this sign-in allows a scope (sign-ins made before a scope was added lack it). */
export const can = (m: Me, scope: string): boolean => !!m.scopes?.includes(scope);

/** Quran Foundation returns user text HTML-entity-encoded: decode it once, for textContent. */
export function decodeEntities(s: string): string {
  // Parsing as a document decodes the entities without ever turning the input into markup.
  const doc = new DOMParser().parseFromString(s, "text/html");
  return doc.body.textContent ?? "";
}

/** Today in the visitor's own calendar, as Quran Foundation wants it (YYYY-MM-DD). */
export function today(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
