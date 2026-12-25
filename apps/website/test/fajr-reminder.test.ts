/** The reminder before Fajr: the times (lib/fajr-reminder.ts), and what the service worker does with them (public/sw.js). */
import { readFileSync } from "node:fs";
import { CalculationMethod, Coordinates, PrayerTimes } from "adhan";
import { LOCALES } from "@mihrab/i18n";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fajrMinutes, LEAD, reminders, type State } from "../src/lib/fajr-reminder";
import { placeText } from "../src/lib/place-text";

const MINUTE = 60_000;
const HANOI = { lat: 21.03, lon: 105.85, label: "Hanoi", precise: false, method: "MuslimWorldLeague" };

describe("the times", () => {
  it("are the ones the prayer page shows, day after day", () => {
    const from = new Date(2026, 11, 26, 3, 0);
    const list = fajrMinutes(HANOI, from, 370);
    expect(list).toHaveLength(370);
    for (const i of [0, 1, 100, 369]) {
      const day = new Date(2026, 11, 26 + i, 15);
      const page = new PrayerTimes(
        new Coordinates(HANOI.lat, HANOI.lon),
        day,
        CalculationMethod.MuslimWorldLeague(),
      );
      expect(list[i]).toBe(page.fajr.getTime() / MINUTE);
    }
  });
  it("come a quarter of an hour before, only those still ahead, some weeks at a time", () => {
    const list = fajrMinutes(HANOI, new Date(2026, 11, 26), 100);
    const now = (list[3]! - 10) * MINUTE; // the fourth day's reminder has just gone by
    expect(reminders(list, now)[0]).toBe(list[4]! - 15);
    expect(reminders(list, now)).toHaveLength(45);
  });
  it("leave out days without a Fajr near the pole", () => {
    const north = fajrMinutes({ ...HANOI, lat: 78.2, lon: 15.6 }, new Date(2026, 5, 1), 60);
    expect(north.every(Number.isInteger)).toBe(true);
  });
  it("an unknown method is the page's own fallback", () => {
    const from = new Date(2026, 0, 1);
    expect(fajrMinutes({ ...HANOI, method: "Unknown" }, from, 5)).toEqual(fajrMinutes(HANOI, from, 5));
  });
  it("every language has the words, with the time's place in them", () => {
    for (const l of LOCALES) {
      const w = placeText(l).remind;
      expect(Object.keys(w).sort(), l).toEqual(Object.keys(placeText("ar").remind).sort());
      expect(w.at, l).toContain("{time}");
      expect(w.next, l).toContain("{time}");
    }
  });
});

const source = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
const NOW = Date.UTC(2026, 11, 25, 22, 0);
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const daily = (days: number) => Array.from({ length: days }, (_, i) => NOW / MINUTE + LEAD + i * 1440);
const stateOf = (more: Partial<State> = {}): State => ({
  lang: "ar",
  place: "هانوي، فيتنام",
  zone,
  times: daily(370),
  sent: daily(45).at(-1)!,
  words: placeText("ar").remind,
  ...more,
});

/** Runs the service worker with one saved state, and gives back what it did. */
function worker(state: State | null) {
  const listeners: Record<string, (e: unknown) => void> = {};
  const sub = {
    toJSON: () => ({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "p", auth: "a" } }),
  };
  const did = {
    shown: [] as { title: string; options: { body: string; tag: string; data: { url: string } } }[],
    posted: [] as { times: number[]; was?: string }[],
    saved: state,
    opened: [] as string[],
    pages: [] as unknown[],
  };
  const self = {
    location: new URL("https://kunuzalmihrab.com/sw.js"),
    addEventListener: (name: string, run: (e: unknown) => void) => (listeners[name] = run),
    registration: {
      showNotification: async (title: string, options: never) => void did.shown.push({ title, options }),
      pushManager: { getSubscription: async () => sub },
    },
    clients: { matchAll: async () => did.pages, openWindow: async (u: string) => void did.opened.push(u) },
  };
  const caches = {
    open: async () => ({
      match: async () => (did.saved ? new Response(JSON.stringify(did.saved)) : undefined),
      put: async (_: string, r: Response) => void (did.saved = (await r.json()) as State),
    }),
  };
  const fetch = async (_: string, init: RequestInit) => {
    did.posted.push(JSON.parse(String(init.body)) as { times: number[] });
    return new Response("{}");
  };
  new Function("self", "caches", "fetch", source)(self, caches, fetch);
  const fire = async (name: string, event: object) => {
    let work: Promise<unknown> | undefined;
    listeners[name]!({ waitUntil: (p: Promise<unknown>) => (work = p), ...event });
    await work;
  };
  return { did, fire };
}
const note = {
  title: "باقي ربع ساعة على أذان الفجر",
  body: "",
  tag: "fajr",
  lang: "ar",
  dir: "rtl",
  navigate: "https://kunuzalmihrab.com/ar/prayer?utm_source=notification",
};
const chrome = { data: { json: () => ({ web_push: 8030, notification: note }) } };

describe("the service worker", () => {
  beforeEach(() => vi.useFakeTimers({ now: NOW, toFake: ["Date"] }));
  afterEach(() => vi.useRealTimers());

  it("writes the adhan's time and the city into the notification", async () => {
    const { did, fire } = worker(stateOf());
    await fire("push", chrome);
    const time = new Intl.DateTimeFormat("ar-EG", { hour: "numeric", minute: "2-digit" }).format(
      NOW + LEAD * MINUTE,
    );
    expect(did.shown).toHaveLength(1);
    expect(did.shown[0]!.title).toBe(note.title);
    expect(did.shown[0]!.options.body).toBe(`الأذان ${time} · هانوي، فيتنام`);
    expect(did.posted).toHaveLength(0);
  });
  it("shows Safari's own form of the message as well", async () => {
    const { did, fire } = worker(stateOf({ place: null }));
    await fire("push", { data: null, notification: note });
    expect(did.shown[0]!.options.body).toMatch(/^الأذان [^·]+$/);
    expect(did.shown[0]!.options.data.url).toBe(note.navigate);
  });
  it("shows the title when nothing is saved, and nothing for a message that is not the site's", async () => {
    const { did, fire } = worker(null);
    await fire("push", chrome);
    expect(did.shown).toHaveLength(1);
    await fire("push", {
      data: {
        json: () => {
          throw new Error("text");
        },
      },
    });
    expect(did.shown).toHaveLength(1);
  });
  it("tells a visitor who has travelled to set the place again", async () => {
    const other = zone === "Asia/Tokyo" ? "Africa/Cairo" : "Asia/Tokyo";
    const { did, fire } = worker(stateOf({ zone: other }));
    await fire("push", chrome);
    expect(did.shown[0]!.options.body).toBe(placeText("ar").remind.moved);
  });
  it("sends the server the next weeks when few are left", async () => {
    const { did, fire } = worker(stateOf({ sent: daily(10).at(-1)! }));
    await fire("push", chrome);
    expect(did.posted).toHaveLength(1);
    expect(did.posted[0]!.times).toHaveLength(45);
    expect(did.posted[0]!.times[0]).toBe(NOW / MINUTE + 1440);
    expect(did.saved!.sent).toBe(NOW / MINUTE + LEAD + 45 * 1440);
  });
  it("keeps the reminder when the browser gets a new address", async () => {
    const { did, fire } = worker(stateOf());
    await fire("pushsubscriptionchange", { oldSubscription: { endpoint: "https://old" } });
    expect(did.posted[0]!.was).toBe("https://old");
  });
  it("a press goes to the open page, which plays on, and opens a new one only without it", async () => {
    const press = { notification: { close: () => undefined, data: { url: note.navigate } } };
    const { did, fire } = worker(stateOf());
    const asked: unknown[] = [];
    did.pages = [
      {
        focused: true,
        focus() {
          return Promise.resolve(this);
        },
        postMessage: (m: unknown, [port]: MessagePort[]) => {
          asked.push(m);
          port!.postMessage(true);
        },
      },
    ];
    await fire("notificationclick", press);
    expect(asked).toEqual([{ kunuzOpen: "/ar/prayer?utm_source=notification" }]);
    expect(did.opened).toHaveLength(0);
    did.pages = [];
    await fire("notificationclick", press);
    expect(did.opened).toEqual(["https://kunuzalmihrab.com/ar/prayer?utm_source=notification"]);
  });
});
