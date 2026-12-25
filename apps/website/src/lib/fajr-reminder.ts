/**
 * «ذكّرني قبل أذان الفجر بربع ساعة» on the prayer page. The times are worked out here, from the place and the
 * method the page shows, so the reminder and the page never differ. The place stays on the device: the server
 * (apps/api/src/push-hub.ts) gets only the minutes at which to send, for the coming weeks.
 *
 * The times of a whole year are left where the service worker (public/sw.js) finds them: it writes the time of
 * the adhan into the notification, and sends the server the next weeks when few are left.
 */
import { CalculationMethod, Coordinates, PrayerTimes } from "adhan";
import { appleTouch } from "./device";
import { followCalendar } from "./prayer-method";
import { KEYS, read, write } from "./storage";

const MINUTE = 60_000;
/** Minutes before the adhan; the server knows it too (LEAD in push-hub.ts), and so does sw.js. */
export const LEAD = 15;
/** Reminders sent to the server at a time. */
const AHEAD = 45;
/** How long the browser may take to get an address from its maker: up to 32 s seen in brand new ones. */
const SUBSCRIBE = 45_000;
const CACHE = "kunuz-push";
const STATE = "/push/state.json";

export interface Place {
  lat: number;
  lon: number;
  label: string;
  precise: boolean;
  method?: string;
}
export interface Words {
  title: string;
  at: string;
  moved: string;
}
/** What the service worker reads. */
export interface State {
  lang: string;
  /** The city's name; null for a place taken from the device's own location. */
  place: string | null;
  /** The device's time zone when the times were made: another one means the visitor has travelled. */
  zone: string;
  /** The Fajr adhan of the coming year, in minutes since 1970. */
  times: number[];
  /** The last adhan the server knows of. */
  sent: number;
  words: Words;
}
export type Answer = "on" | "off" | "install" | "denied" | "failed";

/** The Fajr adhan on `days` days from the one `from` shows on the local clock, in minutes since 1970. */
export function fajrMinutes(place: Place, from: Date, days: number): number[] {
  const name = (place.method ?? "") as "Egyptian";
  const method = typeof CalculationMethod[name] === "function" ? name : "MuslimWorldLeague";
  const coords = new Coordinates(place.lat, place.lon);
  const out: number[] = [];
  for (let i = 0; i < days; i++) {
    const date = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i, 12);
    const params = CalculationMethod[method]();
    followCalendar(params, method, date);
    const at = new PrayerTimes(coords, date, params).fajr.getTime();
    // Near the poles some days have no Fajr of their own.
    if (Number.isFinite(at)) out.push(Math.round(at / MINUTE));
  }
  return out;
}

/** The minutes to send at: the lead taken off, and only those still to come. */
export const reminders = (times: number[], now: number): number[] =>
  times
    .map((t) => t - LEAD)
    .filter((t) => t > now / MINUTE)
    .slice(0, AHEAD);

const standalone = () =>
  matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;
/** On an iPhone notifications exist only for a site opened from the Home Screen. */
export const needsInstall = () => appleTouch() && !standalone();
export const supported = () =>
  needsInstall() || ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window);
export const isOn = () =>
  read(KEYS.fajr, false) && "Notification" in window && Notification.permission === "granted";

/** The next reminder, for the line under the switch. */
export function nextReminder(place: Place, now = Date.now()): Date | null {
  const next = reminders(fajrMinutes(place, new Date(now), 3), now)[0];
  return next === undefined ? null : new Date(next * MINUTE);
}

/** Gives up on what the browser never answers, so the visitor hears something. */
function within<T>(promise: Promise<T>, ms: number, what: string): Promise<T> {
  let timer = 0;
  const late = new Promise<never>((_, no) => {
    timer = window.setTimeout(() => no(new Error(`${what}: no answer`)), ms);
  });
  return Promise.race([promise, late]).finally(() => window.clearTimeout(timer));
}
const worker = () => within(navigator.serviceWorker.ready, 10_000, "service worker");

const bytes = (b64: string) =>
  Uint8Array.from(atob(b64.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function subscription(): Promise<PushSubscription> {
  const { pushManager } = await worker();
  const old = await pushManager.getSubscription();
  if (old) return old;
  const res = await fetch("/push/key");
  if (!res.ok) throw new Error(`key ${res.status}`);
  const { key } = (await res.json()) as { key: string };
  // A browser that was just installed has to sign up with its maker first; that can take very long. What comes
  // in after we gave up is found by the next press.
  const made = pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
  return within(made, SUBSCRIBE, "push service");
}

async function tell(sub: PushSubscription, lang: string, times: number[]): Promise<boolean> {
  const { endpoint, keys } = sub.toJSON();
  const res = await fetch("/push/subscription", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ endpoint, p256dh: keys?.p256dh, auth: keys?.auth, lang, times }),
  });
  return res.ok;
}

async function keep(state: State): Promise<void> {
  const c = await caches.open(CACHE);
  await c.put(
    STATE,
    new Response(JSON.stringify(state), { headers: { "content-type": "application/json" } }),
  );
}
const kept = async (): Promise<State | null> => {
  const saved = await (await caches.open(CACHE)).match(STATE);
  return saved ? ((await saved.json()) as State) : null;
};

/** The state for a place as it is now; `ask` is what the server is to be told. */
function stateFor(place: Place, lang: string, words: Words): { state: State; ask: number[] } {
  const now = Date.now();
  const times = fajrMinutes(place, new Date(now), 370);
  const ask = reminders(times, now);
  const state: State = {
    lang,
    place: place.precise ? null : place.label,
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    times,
    sent: (ask.at(-1) ?? 0) + LEAD,
    words: { title: words.title, at: words.at, moved: words.moved },
  };
  return { state, ask };
}

/** Called straight from the visitor's press: the browser's own question may only be asked then. */
export async function turnOn(place: Place, lang: string, words: Words): Promise<Answer> {
  if (needsInstall()) return "install";
  if ((await Notification.requestPermission()) !== "granted") return "denied";
  try {
    const sub = await subscription();
    const { state, ask } = stateFor(place, lang, words);
    await keep(state);
    if (!(await tell(sub, lang, ask))) {
      // Not kept by the server: this browser's address starts afresh the next time.
      await sub.unsubscribe();
      return "failed";
    }
    write(KEYS.fajr, true);
    return "on";
  } catch (err) {
    console.warn("[kunuz-al-mihrab] the reminder could not be turned on", err);
    return "failed";
  }
}

export async function turnOff(): Promise<void> {
  write(KEYS.fajr, null);
  try {
    const { pushManager } = await worker();
    const sub = await pushManager.getSubscription();
    if (sub) {
      await tell(sub, document.documentElement.lang || "ar", []);
      await sub.unsubscribe();
    }
    await caches.delete(CACHE);
  } catch (err) {
    console.warn("[kunuz-al-mihrab] the reminder could not be turned off cleanly", err);
  }
}

/** The page shows a place while the reminder is on: another place, method or language goes to the server. */
export async function follow(place: Place, lang: string, words: Words): Promise<void> {
  if (!isOn()) return;
  try {
    const { state, ask } = stateFor(place, lang, words);
    const old = await kept();
    const soon = (s: State) => s.times.filter((t) => t > Date.now() / MINUTE + LEAD).slice(0, AHEAD - 1);
    const same =
      old !== null &&
      old.lang === state.lang &&
      old.sent > Date.now() / MINUTE + 1440 &&
      JSON.stringify(soon(old)) === JSON.stringify(soon(state));
    if (same) return await keep({ ...state, sent: old.sent });
    if (await tell(await subscription(), lang, ask)) await keep(state);
  } catch (err) {
    console.warn("[kunuz-al-mihrab] the reminder's times could not be renewed", err);
  }
}
