/** Hijri dates (src/lib/hijri.ts). */
import { describe, expect, it } from "vitest";
import {
  FIRST_YEAR,
  LAST_YEAR,
  isoDay,
  monthLength,
  nextEvents,
  noon,
  toGregorian,
  toHijri,
} from "../src/lib/hijri";

describe("Hijri dates", () => {
  it("gives the Umm al-Qura date of a day", () => {
    expect(toHijri(noon(2026, 12, 25))).toEqual({ y: 1448, m: 7, d: 16 });
    expect(isoDay(toGregorian({ y: 1448, m: 9, d: 1 }))).toBe("2027-02-08");
  });

  it("converts there and back for every month it offers", () => {
    for (let y = FIRST_YEAR; y <= LAST_YEAR; y++) {
      for (let m = 1; m <= 12; m++) {
        const d = monthLength(y, m);
        expect([29, 30]).toContain(d);
        expect(toHijri(toGregorian({ y, m, d }))).toEqual({ y, m, d });
      }
    }
  });

  it("lists the coming dates, nearest first, the day itself included", () => {
    const events = nextEvents(noon(2027, 3, 9));
    expect(events[0]).toMatchObject({ key: "fitr", hijri: { y: 1448, m: 10, d: 1 } });
    expect(events.map((e) => e.date.getTime())).toEqual(
      events.map((e) => e.date.getTime()).sort((a, b) => a - b),
    );
    expect(events.find((e) => e.key === "ramadan")!.hijri.y).toBe(1449);
  });
});
