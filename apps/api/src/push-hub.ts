/**
 * Notifications to visitors who asked for them. For now one: a quarter of an hour before the Fajr adhan
 * (owner request 2026-12-26).
 *
 * The visitor's place never comes here. The page works out the times on the device, as the prayer page does,
 * and sends the minutes at which it wants to be told, some weeks ahead; the service worker (public/sw.js)
 * sends the next weeks when few are left.
 *
 * Free plan, so the sending is made of small steps. One Durable Object (src/notify-hub-do.ts, the instance
 * called "push") holds the list and wakes itself at the next minute somebody waits for. A wake-up may call out
 * 50 times, so it sends to BATCH browsers and rings again at once while more are waiting. Each browser's next
 * minute is written as soon as it was sent to: a wake-up that dies on the way goes on where it stopped.
 *
 * Kept for each browser: the address its maker gave for it (Apple, Google, Mozilla or Microsoft) with its two
 * keys, the language, and the minutes. Turning the reminder off deletes the row, and so does the first answer
 * that says the address is gone.
 *
 * The logic is plain TypeScript so it can be tested; the platform is wired in src/notify-hub-do.ts.
 */
import { authorization, encrypt, fromB64url, newSiteKey, type SiteKey } from "./push-crypto";

const MINUTE = 60_000;
/** Calls out in one wake-up: the free plan's 50, with room to spare. */
export const BATCH = 40;
/** What is left of the 50 for a second try, when the push service answers with a passing fault. */
const SPARE = 8;
/** Connections a Worker may have open at once. */
const AT_ONCE = 6;
/** The reminder comes this many minutes before the adhan (the page sends the minutes with this taken off). */
export const LEAD = 15;
/** A reminder that could not leave in this many minutes is left out: the adhan is near by then. */
const LATE = 10;
/** Subscribed browsers at most: what their visits add stays inside the free plan's daily requests. */
export const MAX_SUBSCRIBERS = 10_000;
/** Minutes a request may carry, and how far ahead they may lie. */
const MAX_TIMES = 60;
const MAX_AHEAD = 100 * 1440;
const SITE = "https://kunuzalmihrab.com";

/** The push services of the browsers. Only these are ever called, whatever a request says. */
const SERVICES = [
  /^fcm\.googleapis\.com$/,
  /^jmt17\.google\.com$/,
  /^([a-z0-9-]+\.)*push\.apple\.com$/,
  /^([a-z0-9-]+\.)*push\.services\.mozilla\.com$/,
  /^([a-z0-9-]+\.)*notify\.windows\.com$/,
];

export interface Ask {
  endpoint: string;
  p256dh: string;
  auth: string;
  lang: string;
  /** Minutes since 1970, in order, in which to send; none = off. */
  times: number[];
  /** The address this browser had before, when its maker changed it. */
  was?: string;
}
/** The words a notification needs, from /data/push/words.json. The service worker adds the adhan's time. */
export interface Words {
  dir: "rtl" | "ltr";
  brand: string;
  /** Said once, when the reminder is turned on. */
  welcome: string;
  title: string;
}
interface Row {
  id: number;
  endpoint: string;
  p256dh: string;
  auth: string;
  lang: string;
  times: string;
  next: number;
}
export interface PushStore {
  sql<T>(query: string, ...values: (string | number | null)[]): T[];
  get<T>(key: string): Promise<T | undefined>;
  put(key: string, value: unknown): Promise<void>;
  getAlarm(): Promise<number | null>;
  setAlarm(at: number): Promise<void>;
}
export interface PushParts {
  words(lang: string): Promise<Words>;
  /** The outside call. */
  call(url: string, init: RequestInit): Promise<Response>;
  /** A line to the owner's Telegram. */
  tell?(text: string): Promise<unknown>;
  now?: () => number;
  pause?: (ms: number) => Promise<unknown>;
}

export function allowedService(endpoint: string): boolean {
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && !u.port && !u.username && SERVICES.some((s) => s.test(u.hostname));
  } catch {
    return false;
  }
}

/** A request's body, checked; null when it is not one of ours. */
export function parseAsk(body: unknown, langs: ReadonlySet<string>, now = Date.now()): Ask | null {
  if (!body || typeof body !== "object") return null;
  const { endpoint, p256dh, auth, lang, times, was } = body as Partial<Record<keyof Ask, unknown>>;
  if (typeof endpoint !== "string" || endpoint.length > 1000 || !allowedService(endpoint)) return null;
  if (typeof p256dh !== "string" || typeof auth !== "string") return null;
  try {
    const key = fromB64url(p256dh);
    if (key.length !== 65 || key[0] !== 4 || fromB64url(auth).length !== 16) return null;
  } catch {
    return null;
  }
  if (typeof lang !== "string" || !langs.has(lang)) return null;
  if (!Array.isArray(times) || times.length > MAX_TIMES) return null;
  const from = Math.floor(now / MINUTE);
  const inOrder = times.every(
    (t: unknown, i) =>
      Number.isInteger(t) && (t as number) < from + MAX_AHEAD && (i === 0 || (t as number) > times[i - 1]),
  );
  if (!inOrder) return null;
  if (was !== undefined && (typeof was !== "string" || was.length > 1000)) return null;
  return { endpoint, p256dh, auth, lang, times: times as number[], ...(was ? { was } : {}) };
}

interface Note {
  title: string;
  body: string;
  path: string;
  tag: string;
}
/**
 * The message, in the form Safari can show by itself («declarative web push»: web_push and notification.navigate)
 * when the service worker does not answer in time. Other browsers hand it to the service worker as it is.
 */
export const messageOf = (n: Note, lang: string, dir: string) =>
  JSON.stringify({
    web_push: 8030,
    mutable: true,
    notification: { title: n.title, body: n.body, navigate: SITE + n.path, lang, dir, tag: n.tag },
  });

/** The push service's answer, or the fault that kept the message from reaching it. */
type Status = number | string;
const arrived = (s: Status) => typeof s === "number" && s >= 200 && s < 300;
const passing = (s: Status) => typeof s === "string" || s === 429 || s >= 500;
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

export class PushHub {
  private key: Promise<SiteKey> | null = null;
  private signed = new Map<string, { text: string; until: number }>();
  private words = new Map<string, Promise<Words>>();
  private ready = false;
  private count: number | null = null;

  constructor(
    private store: PushStore,
    private parts: PushParts,
  ) {}

  private now = () => this.parts.now?.() ?? Date.now();
  private minute = () => Math.floor(this.now() / MINUTE);

  private sql<T>(query: string, ...values: (string | number | null)[]): T[] {
    if (!this.ready) {
      this.store.sql(
        "CREATE TABLE IF NOT EXISTS subs (id INTEGER PRIMARY KEY AUTOINCREMENT, endpoint TEXT NOT NULL UNIQUE, p256dh TEXT NOT NULL, auth TEXT NOT NULL, lang TEXT NOT NULL, times TEXT NOT NULL, next INTEGER NOT NULL)",
      );
      this.store.sql("CREATE INDEX IF NOT EXISTS subs_next ON subs (next)");
      this.ready = true;
    }
    return this.store.sql<T>(query, ...values);
  }

  /** The site's own key pair: made here the first time, and never anywhere else. */
  siteKey(): Promise<SiteKey> {
    this.key ??= (async () => {
      const kept = await this.store.get<SiteKey>("key");
      if (kept) return kept;
      const made = await newSiteKey();
      await this.store.put("key", made);
      return made;
    })();
    return this.key;
  }

  private size(): number {
    this.count ??= this.sql<{ n: number }>("SELECT COUNT(*) AS n FROM subs")[0]?.n ?? 0;
    return this.count;
  }

  private remove(endpoint: string) {
    const size = this.size();
    const gone = this.sql<{ id: number }>("DELETE FROM subs WHERE endpoint = ? RETURNING id", endpoint);
    this.count = size - gone.length;
  }

  /** On, off, or other times, for one browser. A new one is kept only once its first notification went through. */
  async save(a: Ask): Promise<"on" | "off" | "full" | "refused"> {
    const known = (endpoint: string) =>
      this.sql("SELECT id FROM subs WHERE endpoint = ?", endpoint).length > 0;
    if (a.was && a.was !== a.endpoint) {
      if (known(a.endpoint)) this.remove(a.was);
      else this.sql("UPDATE subs SET endpoint = ? WHERE endpoint = ?", a.endpoint, a.was);
    }
    const times = a.times.filter((t) => t > this.minute());
    if (times.length === 0) {
      this.remove(a.endpoint);
      return "off";
    }
    if (!known(a.endpoint)) {
      if (this.size() >= MAX_SUBSCRIBERS) {
        await this.tellFull();
        return "full";
      }
      const w = await this.wordsOf(a.lang);
      const hello = { title: w.brand, body: w.welcome, path: `/${a.lang}/prayer`, tag: "hello" };
      // An address made a moment ago is not always known to every server of the push service yet: Google said
      // «gone» (410) to five of nine new ones, and took most of them some seconds later (measured 2026-12-26).
      const status = await this.insist(
        () => this.send(a, messageOf(hello, a.lang, w.dir), "hello", 600),
        (s) => passing(s) || s === 404 || s === 410,
        { left: 5 },
        [1000, 2000, 4000, 6000, 8000],
      );
      if (!arrived(status)) {
        const { host } = new URL(a.endpoint);
        console.error(JSON.stringify({ level: "error", route: "push", refused: status, host }));
        return "refused";
      }
    }
    const size = this.size();
    const isNew = !known(a.endpoint);
    this.sql(
      "INSERT INTO subs (endpoint, p256dh, auth, lang, times, next) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, lang = excluded.lang, times = excluded.times, next = excluded.next",
      a.endpoint,
      a.p256dh,
      a.auth,
      a.lang,
      JSON.stringify(times),
      times[0]!,
    );
    if (isNew) this.count = size + 1;
    await this.wake();
    return "on";
  }

  private async tellFull() {
    if (await this.store.get<boolean>("told-full")) return;
    await this.store.put("told-full", true);
    await this.parts.tell?.(
      `🔔 تذكير الفجر في كنوز المحراب وصل لأقصى عدد مشتركين (${MAX_SUBSCRIBERS.toLocaleString("ar-EG")}). المشتركين الحاليين شغالين عادي، والجديد مش هيقدر يشترك.`,
    );
  }

  /** Sets the alarm for the next minute somebody waits for. Called every hour by the site's own cron as well,
   *  should the platform ever have given up on the alarm. */
  async wake(): Promise<void> {
    const next = this.sql<{ m: number | null }>("SELECT MIN(next) AS m FROM subs")[0]?.m;
    if (typeof next !== "number") return;
    const at = Math.max(next * MINUTE, this.now());
    const set = await this.store.getAlarm();
    if (set === null || set > at || set < at - MINUTE) await this.store.setAlarm(at);
  }

  /**
   * One wake-up: up to BATCH notifications, then the next alarm. `retry` is how many times the platform has
   * already tried this one; after a failure it takes a smaller step.
   */
  async alarm(retry = 0): Promise<void> {
    const now = this.minute();
    // Too late to be of use (the site was down, or the day's free allowance was used up): on to their next one.
    const missed = this.sql<Row>("SELECT * FROM subs WHERE next < ? ORDER BY next LIMIT 200", now - LATE);
    for (const row of missed) this.next(row, now);
    const due = this.sql<Row>(
      "SELECT * FROM subs WHERE next BETWEEN ? AND ? ORDER BY next, id LIMIT ?",
      now - LATE,
      now,
      Math.max(5, BATCH >> retry),
    );
    const wrong: Record<string, number> = {};
    const queue = [...due];
    const spare = { left: SPARE };
    const worker = async () => {
      for (let row = queue.shift(); row; row = queue.shift()) {
        const status = await this.insist(() => this.remind(row), passing, spare);
        this.next(row, now);
        // Gone for good: the visitor turned notifications off, or removed the site from the phone.
        if (status === 404 || status === 410) this.remove(row.endpoint);
        else if (!arrived(status)) wrong[status] = (wrong[status] ?? 0) + 1;
      }
    };
    await Promise.all(Array.from({ length: Math.min(AT_ONCE, due.length) }, worker));
    if (Object.keys(wrong).length)
      console.error(JSON.stringify({ level: "error", route: "push", sent: due.length, wrong }));
    await this.wake();
  }

  /** Writes a browser's next minute; one whose minutes ran out has not been back for weeks, and is forgotten. */
  private next(row: Row, now: number) {
    const next = (JSON.parse(row.times) as number[]).find((t) => t > now);
    // Only if it still waits for the same minute: the visitor may have sent other times meanwhile.
    if (next === undefined) {
      const size = this.size();
      const gone = this.sql("DELETE FROM subs WHERE id = ? AND next = ? RETURNING id", row.id, row.next);
      this.count = size - gone.length;
    } else this.sql("UPDATE subs SET next = ? WHERE id = ? AND next = ?", next, row.id, row.next);
  }

  private async remind(row: Row): Promise<number> {
    const w = await this.wordsOf(row.lang);
    const note = {
      title: w.title,
      body: "",
      path: `/${row.lang}/prayer?utm_source=notification&utm_medium=fajr`,
      tag: "fajr",
    };
    // A phone that is off or without internet until the adhan gets nothing.
    const left = Math.max(60, Math.round(((row.next + LEAD) * MINUTE - this.now()) / 1000));
    return this.send(row, messageOf(note, row.lang, w.dir), "fajr", left);
  }

  /** What passes by itself is tried again a moment later, as long as `spare` has calls left. */
  private async insist(
    send: () => Promise<number>,
    again: (status: Status) => boolean,
    spare: { left: number },
    pauses = [1000, 3000],
  ): Promise<Status> {
    for (let i = 0; ; i++) {
      const status = await send().catch((err: unknown) => String(err));
      const pause = pauses[i];
      if (pause === undefined || !again(status) || spare.left <= 0) return status;
      spare.left--;
      await (this.parts.pause ?? wait)(pause);
    }
  }

  private wordsOf(lang: string): Promise<Words> {
    let p = this.words.get(lang);
    if (!p) {
      p = this.parts.words(lang);
      this.words.set(lang, p);
      // What failed is asked for again the next time.
      p.catch(() => this.words.delete(lang));
    }
    return p;
  }

  private async send(
    to: Pick<Ask, "endpoint" | "p256dh" | "auth">,
    message: string,
    topic: string,
    ttl: number,
  ): Promise<number> {
    const { origin } = new URL(to.endpoint);
    let sign = this.signed.get(origin);
    if (!sign || sign.until < this.now()) {
      const text = await authorization(await this.siteKey(), origin, SITE, this.now());
      sign = { text, until: this.now() + 11 * 60 * MINUTE };
      this.signed.set(origin, sign);
    }
    const res = await this.parts.call(to.endpoint, {
      method: "POST",
      redirect: "manual",
      headers: {
        authorization: sign.text,
        "content-encoding": "aes128gcm",
        "content-type": "application/octet-stream",
        ttl: String(ttl),
        // A newer one takes the place of one that has not reached the device yet.
        topic,
        // The hour matters: a sleeping phone is woken for it.
        urgency: "high",
      },
      body: await encrypt(message, to.p256dh, to.auth),
      signal: AbortSignal.timeout(10_000),
    });
    await res.body?.cancel();
    return res.status;
  }
}
