/**
 * Tells the site (POST /t) about a visit, a surah played or a surah downloaded, for the owner's
 * Telegram notifications. Only on the public site; sends no identifiers (see apps/api/src/notify.ts).
 */
type Event = { e: "visit"; p: string; r: string } | { e: "play" | "download"; s: number; rid: number };

const PUBLIC_HOST = "kunuzalmihrab.com";
const sent = new Set<string>();

export function notify(event: Event): void {
  if (typeof location === "undefined" || location.hostname !== PUBLIC_HOST || navigator.webdriver) return;
  const key = JSON.stringify(event);
  if (event.e !== "visit" && sent.has(key)) return; // one message per surah per page session
  sent.add(key);
  try {
    const body = new Blob([key], { type: "text/plain" });
    if (!navigator.sendBeacon?.("/t", body)) void fetch("/t", { method: "POST", body, keepalive: true });
  } catch {
    // notifications are best-effort
  }
}

/** One visit message per browser session, for the first page opened. */
export function notifyVisit(): void {
  try {
    if (sessionStorage.getItem("kunuz:visit")) return;
    sessionStorage.setItem("kunuz:visit", "1");
  } catch {
    return;
  }
  notify({ e: "visit", p: location.pathname, r: document.referrer });
}
