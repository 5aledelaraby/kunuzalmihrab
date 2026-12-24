/**
 * Hijri dates by the Umm al-Qura calendar, from the calendar tables built into JavaScript (the build
 * and the browser use the same code). A day is a Date at noon UTC, so no time zone moves it.
 */
export interface HijriDate {
  y: number;
  m: number;
  d: number;
}

/** The years the Umm al-Qura tables cover well. */
export const FIRST_YEAR = 1318;
export const LAST_YEAR = 1500;

const DAY = 86_400_000;
const PARTS = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", {
  day: "numeric",
  month: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

export const noon = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d, 12));
export const addDays = (date: Date, n: number) => new Date(date.getTime() + n * DAY);
export const daysBetween = (from: Date, to: Date) => Math.round((to.getTime() - from.getTime()) / DAY);

export function toHijri(date: Date): HijriDate {
  const [m, d, y] = PARTS.format(date).match(/\d+/g)!.map(Number) as [number, number, number];
  return { y, m, d };
}

/** The first day of a Hijri month, in the Gregorian calendar. */
export function monthStart(y: number, m: number): Date {
  // Within a few days by the mean length of the lunar month, then to the exact day.
  const months = (y - 1) * 12 + (m - 1);
  let date = addDays(noon(622, 7, 19), Math.round(months * 29.530589));
  for (let i = 0; i < 40; i++) {
    const h = toHijri(date);
    const off = (h.y - y) * 12 + (h.m - m);
    if (off === 0) return addDays(date, 1 - h.d);
    date = addDays(date, off > 0 ? -h.d : 31 - h.d);
  }
  throw new Error(`No first day found for the Hijri month ${m}/${y}`);
}

export function monthLength(y: number, m: number): number {
  return daysBetween(monthStart(y, m), m === 12 ? monthStart(y + 1, 1) : monthStart(y, m + 1));
}

export const toGregorian = ({ y, m, d }: HijriDate): Date => addDays(monthStart(y, m), d - 1);

export type EventKey = "newYear" | "ashura" | "ramadan" | "fitr" | "arafah" | "adha";

const EVENTS: { key: EventKey; m: number; d: number }[] = [
  { key: "newYear", m: 1, d: 1 },
  { key: "ashura", m: 1, d: 10 },
  { key: "ramadan", m: 9, d: 1 },
  { key: "fitr", m: 10, d: 1 },
  { key: "arafah", m: 12, d: 9 },
  { key: "adha", m: 12, d: 10 },
];

/** Each event's next date from a day on (that day included), the nearest first. */
export function nextEvents(from: Date): { key: EventKey; hijri: HijriDate; date: Date }[] {
  const { y } = toHijri(from);
  return EVENTS.map((e) => {
    const find = (year: number) => ({
      key: e.key,
      hijri: { y: year, m: e.m, d: e.d },
      date: toGregorian({ y: year, m: e.m, d: e.d }),
    });
    const now = find(y);
    return now.date.getTime() >= from.getTime() ? now : find(y + 1);
  }).sort((a, b) => a.date.getTime() - b.date.getTime());
}

/** How a language writes dates: its number and date format, its month names, its Hijri date pattern. */
export interface HijriWords {
  intl: string;
  fmt: string;
  monthNames: string[];
}

export function writeHijri(words: HijriWords, h: HijriDate): string {
  const num = (v: number) => new Intl.NumberFormat(words.intl, { useGrouping: false }).format(v);
  return words.fmt
    .replace("{d}", num(h.d))
    .replace("{m}", words.monthNames[h.m - 1]!)
    .replace("{n}", num(h.m))
    .replace("{y}", num(h.y));
}

export function writeGregorian(words: HijriWords, date: Date): string {
  return new Intl.DateTimeFormat(words.intl, {
    calendar: "gregory",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export const isoDay = (date: Date) => date.toISOString().slice(0, 10);
