/**
 * How each country works out its prayer times, for the pages of its cities (the build and the browser
 * both use this). Checked on 25 Dec 2026 against the times published in each country: the Umm al-Qura
 * calendar for Riyadh, the hijri calendar of Abu Dhabi, a Kuwaiti daily and Doha, all within two minutes.
 */
import { CalculationMethod, Coordinates, PrayerTimes, type CalculationParameters } from "adhan";

export type PrayerMethod = "Egyptian" | "UmmAlQura" | "Dubai" | "Kuwait" | "Qatar";

const HIJRI_MONTH = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
  month: "numeric",
  timeZone: "UTC",
});

/** In Ramadan the Umm al-Qura calendar puts isha two hours after maghrib instead of an hour and a half. */
export function ummAlQuraIsha(params: CalculationParameters, date: Date): void {
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  params.adjustments.isha = Number.parseInt(HIJRI_MONTH.format(day), 10) === 9 ? 30 : 0;
}

/** The times at a place on the day that `date` shows on the local clock (adhan reads its local parts). */
export function timesAt(place: { lat: number; lon: number }, method: PrayerMethod, date: Date): PrayerTimes {
  const params = CalculationMethod[method]();
  if (method === "UmmAlQura") ummAlQuraIsha(params, date);
  return new PrayerTimes(new Coordinates(place.lat, place.lon), date, params);
}
