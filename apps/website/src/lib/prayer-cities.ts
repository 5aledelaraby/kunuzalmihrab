/**
 * The Egyptian cities that have a prayer-times page of their own (Arabic): people search "اذان الفجر
 * في الضبعة" and "مواقيت الصلاة الرحاب", not only the capital. Times are worked out from each city's
 * place with the Egyptian General Authority of Survey's angles, the method of the /prayer page in Egypt.
 */
import { CalculationMethod, Coordinates, PrayerTimes } from "adhan";
import { distanceKm } from "./qibla";

export interface PrayerCity {
  slug: string;
  name: string;
  lat: number;
  lon: number;
}

export const EGYPT_CITIES: PrayerCity[] = [
  { slug: "cairo", name: "القاهرة", lat: 30.044, lon: 31.236 },
  { slug: "giza", name: "الجيزة", lat: 30.013, lon: 31.209 },
  { slug: "new-cairo", name: "القاهرة الجديدة والتجمع الخامس", lat: 30.008, lon: 31.428 },
  { slug: "rehab", name: "الرحاب", lat: 30.058, lon: 31.491 },
  { slug: "madinaty", name: "مدينتي", lat: 30.092, lon: 31.64 },
  { slug: "shorouk", name: "الشروق", lat: 30.14, lon: 31.62 },
  { slug: "badr", name: "مدينة بدر", lat: 30.136, lon: 31.715 },
  { slug: "new-capital", name: "العاصمة الإدارية الجديدة", lat: 30.02, lon: 31.76 },
  { slug: "obour", name: "العبور", lat: 30.23, lon: 31.47 },
  { slug: "helwan", name: "حلوان", lat: 29.85, lon: 31.334 },
  { slug: "shubra-elkheima", name: "شبرا الخيمة", lat: 30.129, lon: 31.242 },
  { slug: "sixth-october", name: "السادس من أكتوبر", lat: 29.972, lon: 30.944 },
  { slug: "sheikh-zayed", name: "الشيخ زايد", lat: 30.049, lon: 30.976 },
  { slug: "tenth-ramadan", name: "العاشر من رمضان", lat: 30.296, lon: 31.741 },
  { slug: "alexandria", name: "الإسكندرية", lat: 31.2, lon: 29.919 },
  { slug: "borg-elarab", name: "برج العرب", lat: 30.916, lon: 29.543 },
  { slug: "alamein", name: "العلمين", lat: 30.83, lon: 28.955 },
  { slug: "dabaa", name: "الضبعة", lat: 31.033, lon: 28.433 },
  { slug: "marsa-matrouh", name: "مرسى مطروح", lat: 31.353, lon: 27.237 },
  { slug: "siwa", name: "سيوة", lat: 29.204, lon: 25.519 },
  { slug: "sallum", name: "السلوم", lat: 31.57, lon: 25.16 },
  { slug: "banha", name: "بنها", lat: 30.466, lon: 31.185 },
  { slug: "qalyub", name: "قليوب", lat: 30.18, lon: 31.206 },
  { slug: "tanta", name: "طنطا", lat: 30.789, lon: 31.0 },
  { slug: "mahalla", name: "المحلة الكبرى", lat: 30.97, lon: 31.167 },
  { slug: "mansoura", name: "المنصورة", lat: 31.041, lon: 31.38 },
  { slug: "mit-ghamr", name: "ميت غمر", lat: 30.716, lon: 31.259 },
  { slug: "damietta", name: "دمياط", lat: 31.417, lon: 31.815 },
  { slug: "new-damietta", name: "دمياط الجديدة", lat: 31.44, lon: 31.68 },
  { slug: "ras-elbar", name: "رأس البر", lat: 31.51, lon: 31.83 },
  { slug: "port-said", name: "بورسعيد", lat: 31.265, lon: 32.302 },
  { slug: "ismailia", name: "الإسماعيلية", lat: 30.596, lon: 32.271 },
  { slug: "suez", name: "السويس", lat: 29.974, lon: 32.526 },
  { slug: "ain-sokhna", name: "العين السخنة", lat: 29.6, lon: 32.34 },
  { slug: "zagazig", name: "الزقازيق", lat: 30.588, lon: 31.502 },
  { slug: "bilbeis", name: "بلبيس", lat: 30.42, lon: 31.562 },
  { slug: "shibin-elkom", name: "شبين الكوم", lat: 30.554, lon: 31.009 },
  { slug: "menouf", name: "منوف", lat: 30.466, lon: 30.933 },
  { slug: "sadat", name: "مدينة السادات", lat: 30.37, lon: 30.51 },
  { slug: "kafr-elsheikh", name: "كفر الشيخ", lat: 31.111, lon: 30.939 },
  { slug: "desouk", name: "دسوق", lat: 31.132, lon: 30.648 },
  { slug: "baltim", name: "بلطيم", lat: 31.58, lon: 31.09 },
  { slug: "damanhour", name: "دمنهور", lat: 31.034, lon: 30.469 },
  { slug: "kafr-eldawwar", name: "كفر الدوار", lat: 31.134, lon: 30.129 },
  { slug: "rashid", name: "رشيد", lat: 31.404, lon: 30.416 },
  { slug: "fayoum", name: "الفيوم", lat: 29.31, lon: 30.842 },
  { slug: "beni-suef", name: "بني سويف", lat: 29.066, lon: 31.099 },
  { slug: "minya", name: "المنيا", lat: 28.11, lon: 30.75 },
  { slug: "mallawi", name: "ملوي", lat: 27.731, lon: 30.842 },
  { slug: "assiut", name: "أسيوط", lat: 27.18, lon: 31.184 },
  { slug: "sohag", name: "سوهاج", lat: 26.556, lon: 31.695 },
  { slug: "girga", name: "جرجا", lat: 26.338, lon: 31.892 },
  { slug: "qena", name: "قنا", lat: 26.155, lon: 32.716 },
  { slug: "nag-hammadi", name: "نجع حمادي", lat: 26.05, lon: 32.241 },
  { slug: "luxor", name: "الأقصر", lat: 25.687, lon: 32.64 },
  { slug: "esna", name: "إسنا", lat: 25.293, lon: 32.554 },
  { slug: "edfu", name: "إدفو", lat: 24.978, lon: 32.876 },
  { slug: "kom-ombo", name: "كوم أمبو", lat: 24.477, lon: 32.946 },
  { slug: "aswan", name: "أسوان", lat: 24.089, lon: 32.9 },
  { slug: "abu-simbel", name: "أبو سمبل", lat: 22.337, lon: 31.625 },
  { slug: "hurghada", name: "الغردقة", lat: 27.257, lon: 33.812 },
  { slug: "safaga", name: "سفاجا", lat: 26.75, lon: 33.937 },
  { slug: "quseir", name: "القصير", lat: 26.104, lon: 34.278 },
  { slug: "marsa-alam", name: "مرسى علم", lat: 25.068, lon: 34.879 },
  { slug: "ras-gharib", name: "رأس غارب", lat: 28.358, lon: 33.078 },
  { slug: "sharm-elsheikh", name: "شرم الشيخ", lat: 27.915, lon: 34.33 },
  { slug: "dahab", name: "دهب", lat: 28.501, lon: 34.513 },
  { slug: "el-tor", name: "الطور", lat: 28.242, lon: 33.623 },
  { slug: "arish", name: "العريش", lat: 31.132, lon: 33.803 },
  { slug: "kharga", name: "الخارجة", lat: 25.451, lon: 30.546 },
  { slug: "dakhla", name: "الداخلة", lat: 25.495, lon: 28.98 },
  { slug: "farafra", name: "الفرافرة", lat: 27.057, lon: 27.97 },
  { slug: "bahariya", name: "الواحات البحرية", lat: 28.349, lon: 28.866 },
];

export const PRAYERS = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"] as const;
export type Prayer = (typeof PRAYERS)[number];
export const PRAYER_NAMES: Record<Prayer, string> = {
  fajr: "الفجر",
  sunrise: "الشروق",
  dhuhr: "الظهر",
  asr: "العصر",
  maghrib: "المغرب",
  isha: "العشاء",
};

const ZONE = "Africa/Cairo";
const CLOCK = new Intl.DateTimeFormat("ar-EG", { hour: "numeric", minute: "2-digit", timeZone: ZONE });
const MINUTES = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: ZONE });
const HIJRI = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
  day: "numeric",
  month: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

/** A calendar day, at noon UTC so that no time zone moves it to its neighbour. */
export const day = (year: number, month: number, date: number) =>
  new Date(Date.UTC(year, month - 1, date, 12));
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);

export type DayTimes = Record<Prayer, string>;

function timesOn(city: PrayerCity, date: Date): PrayerTimes {
  // adhan reads the local date of the Date it is given; the parts are passed so that the build
  // machine's time zone does not matter.
  const local = new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return new PrayerTimes(new Coordinates(city.lat, city.lon), local, CalculationMethod.Egyptian());
}

export function dayTimes(city: PrayerCity, date: Date): DayTimes {
  const t = timesOn(city, date);
  return Object.fromEntries(PRAYERS.map((p) => [p, CLOCK.format(t[p])])) as DayTimes;
}

/** The earliest and the latest a prayer comes in the year, on the clock people use (summer time included). */
export function yearRange(city: PrayerCity, prayer: Prayer, year: number): { first: string; last: string } {
  let first: { m: number; at: Date } | null = null;
  let last: { m: number; at: Date } | null = null;
  for (let d = day(year, 1, 1); d.getUTCFullYear() === year; d = addDays(d, 1)) {
    const at = timesOn(city, d)[prayer];
    const [h, min] = MINUTES.format(at).split(":").map(Number) as [number, number];
    const m = h * 60 + min;
    if (!first || m < first.m) first = { m, at };
    if (!last || m > last.m) last = { m, at };
  }
  return { first: CLOCK.format(first!.at), last: CLOCK.format(last!.at) };
}

const hijri = (d: Date) => {
  const [month, date, year] = HIJRI.format(d)
    .replace(/[^\d/]/g, "")
    .split("/")
    .map(Number) as [number, number, number];
  return { month, date, year };
};

/**
 * The Ramadan to show: the one under way or the next, by the Umm al-Qura calendar. Thirty days are
 * listed; `length` is how many the calendar gives (the sighting of the moon decides).
 */
export function nextRamadan(from: Date): { hijriYear: number; days: Date[]; length: number } {
  let d = day(from.getUTCFullYear(), from.getUTCMonth() + 1, from.getUTCDate());
  // Inside Ramadan, go back to its first day.
  while (hijri(d).month === 9 && hijri(d).date > 1) d = addDays(d, -1);
  while (!(hijri(d).month === 9 && hijri(d).date === 1)) d = addDays(d, 1);
  const days = Array.from({ length: 30 }, (_, i) => addDays(d, i));
  return { hijriYear: hijri(d).year, days, length: days.filter((x) => hijri(x).month === 9).length };
}

export function nearestCities(city: PrayerCity, count: number): PrayerCity[] {
  return EGYPT_CITIES.filter((c) => c.slug !== city.slug)
    .map((c) => ({ c, d: distanceKm(city.lat, city.lon, c.lat, c.lon) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, count)
    .map((x) => x.c);
}
