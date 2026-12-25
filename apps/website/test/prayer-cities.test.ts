/** Prayer times of the cities (src/lib/prayer-cities.ts), against the times published in each country. */
import { describe, expect, it } from "vitest";
import {
  PRAYERS,
  PRAYER_CITIES,
  PRAYER_COUNTRIES,
  RAMADAN_COUNTRIES,
  countryOf,
  nearestCities,
} from "../src/lib/prayer-cities";
import { timesAt } from "../src/lib/prayer-method";

const city = (slug: string) => PRAYER_CITIES.find((c) => c.slug === slug)!;
/** Minutes since midnight on the city's clock. */
function minutes(slug: string, y: number, m: number, d: number) {
  const c = city(slug);
  const { method, zone } = countryOf(c);
  const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: zone });
  const t = timesAt(c, method, new Date(y, m - 1, d));
  return PRAYERS.map((p) => {
    const [h, min] = clock.format(t[p]).split(":").map(Number) as [number, number];
    return h * 60 + min;
  });
}

describe("the prayer times of the cities", () => {
  it.each([
    // The Umm al-Qura calendar.
    ["riyadh", 2026, 12, 24, "5:11 6:35 11:53 14:52 17:11 18:41"],
    // The hijri calendar of Abu Dhabi for 1447.
    ["abu-dhabi", 2025, 12, 25, "5:42 7:00 12:25 15:22 17:44 19:03"],
    ["abu-dhabi", 2025, 6, 26, "4:06 5:32 12:28 15:46 19:18 20:44"],
    ["abu-dhabi", 2026, 2, 19, "5:36 6:50 12:39 15:54 18:22 19:36"],
    // Al-Anba, Kuwait.
    ["kuwait", 2026, 12, 25, "5:14 6:39 11:47 14:37 16:55 18:17"],
    ["doha", 2026, 12, 25, "4:55 6:17 11:34 14:31 16:51 18:21"],
  ])("are within two minutes of the published ones in %s, %i-%i-%i", (slug, y, m, d, published) => {
    const ours = minutes(slug, y, m, d);
    published.split(" ").forEach((time, i) => {
      const [h, min] = time.split(":").map(Number) as [number, number];
      expect(Math.abs(ours[i]! - (h * 60 + min)), `${slug} ${PRAYERS[i]}`).toBeLessThanOrEqual(2);
    });
  });

  it("puts isha two hours after maghrib in Ramadan in Saudi Arabia, and an hour and a half otherwise", () => {
    const gap = (y: number, m: number, d: number) => {
      const t = minutes("makkah", y, m, d);
      return t[5]! - t[4]!;
    };
    expect(gap(2027, 2, 20)).toBe(120);
    expect(gap(2027, 4, 20)).toBe(90);
  });

  it("has one address and one name per city, and a main city per country", () => {
    expect(new Set(PRAYER_CITIES.map((c) => c.slug)).size).toBe(PRAYER_CITIES.length);
    expect(new Set(PRAYER_CITIES.map((c) => c.name)).size).toBe(PRAYER_CITIES.length);
    for (const c of PRAYER_COUNTRIES) expect(c.cities.map((x) => x.slug)).toContain(c.main);
    expect(RAMADAN_COUNTRIES.map((c) => c.slug)).toEqual(["egypt", "saudi", "uae"]);
    expect(nearestCities(city("hail"), 3).map((c) => c.slug)).toContain("buraydah");
  });
});
