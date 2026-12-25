/**
 * The cities that have a prayer-times page of their own (Arabic): people search "اذان الفجر في الضبعة"
 * and "مواقيت الصلاة في حائل", not only the capital. Times are worked out from each city's place by its
 * country's own method (lib/prayer-method.ts). Kuwait and Qatar publish one timetable for the country.
 */
import type { PrayerTimes } from "adhan";
import { timesAt, type PrayerMethod } from "./prayer-method";
import { distanceKm } from "./qibla";

export interface PrayerCity {
  slug: string;
  name: string;
  lat: number;
  lon: number;
}

const EGYPT: PrayerCity[] = [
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

const SAUDI: PrayerCity[] = [
  { slug: "makkah", name: "مكة المكرمة", lat: 21.423, lon: 39.826 },
  { slug: "madinah", name: "المدينة المنورة", lat: 24.468, lon: 39.611 },
  { slug: "riyadh", name: "الرياض", lat: 24.69, lon: 46.72 },
  { slug: "jeddah", name: "جدة", lat: 21.543, lon: 39.198 },
  { slug: "taif", name: "الطائف", lat: 21.27, lon: 40.416 },
  { slug: "dammam", name: "الدمام", lat: 26.434, lon: 50.103 },
  { slug: "khobar", name: "الخبر", lat: 26.279, lon: 50.208 },
  { slug: "dhahran", name: "الظهران", lat: 26.288, lon: 50.114 },
  { slug: "qatif", name: "القطيف", lat: 26.565, lon: 50.009 },
  { slug: "sayhat", name: "سيهات", lat: 26.485, lon: 50.04 },
  { slug: "safwa", name: "صفوى", lat: 26.65, lon: 49.955 },
  { slug: "ras-tanura", name: "رأس تنورة", lat: 26.64, lon: 50.16 },
  { slug: "jubail", name: "الجبيل", lat: 27.011, lon: 49.658 },
  { slug: "ahsa", name: "الأحساء", lat: 25.383, lon: 49.587 },
  { slug: "abqaiq", name: "بقيق", lat: 25.934, lon: 49.669 },
  { slug: "nairyah", name: "النعيرية", lat: 27.476, lon: 48.488 },
  { slug: "khafji", name: "الخفجي", lat: 28.439, lon: 48.491 },
  { slug: "hafar-albatin", name: "حفر الباطن", lat: 28.434, lon: 45.97 },
  { slug: "kharj", name: "الخرج", lat: 24.155, lon: 47.32 },
  { slug: "diriyah", name: "الدرعية", lat: 24.75, lon: 46.57 },
  { slug: "muzahimiyah", name: "المزاحمية", lat: 24.48, lon: 46.26 },
  { slug: "quwayiyah", name: "القويعية", lat: 24.05, lon: 45.27 },
  { slug: "hotat-bani-tamim", name: "حوطة بني تميم", lat: 23.52, lon: 46.84 },
  { slug: "aflaj", name: "الأفلاج", lat: 22.28, lon: 46.73 },
  { slug: "wadi-aldawasir", name: "وادي الدواسر", lat: 20.49, lon: 44.8 },
  { slug: "dawadmi", name: "الدوادمي", lat: 24.507, lon: 44.392 },
  { slug: "afif", name: "عفيف", lat: 23.91, lon: 42.919 },
  { slug: "shaqra", name: "شقراء", lat: 25.241, lon: 45.254 },
  { slug: "majmaah", name: "المجمعة", lat: 25.906, lon: 45.342 },
  { slug: "zulfi", name: "الزلفي", lat: 26.3, lon: 44.815 },
  { slug: "buraydah", name: "بريدة", lat: 26.326, lon: 43.975 },
  { slug: "unaizah", name: "عنيزة", lat: 26.084, lon: 43.994 },
  { slug: "arrass", name: "الرس", lat: 25.869, lon: 43.497 },
  { slug: "bukayriyah", name: "البكيرية", lat: 26.14, lon: 43.66 },
  { slug: "mithnab", name: "المذنب", lat: 25.86, lon: 44.222 },
  { slug: "hail", name: "حائل", lat: 27.522, lon: 41.691 },
  { slug: "tabuk", name: "تبوك", lat: 28.391, lon: 36.568 },
  { slug: "tayma", name: "تيماء", lat: 27.632, lon: 38.546 },
  { slug: "duba", name: "ضباء", lat: 27.351, lon: 35.69 },
  { slug: "alwajh", name: "الوجه", lat: 26.243, lon: 36.462 },
  { slug: "umluj", name: "أملج", lat: 25.03, lon: 37.265 },
  { slug: "haql", name: "حقل", lat: 29.296, lon: 34.944 },
  { slug: "alula", name: "العلا", lat: 26.622, lon: 37.915 },
  { slug: "khaybar", name: "خيبر", lat: 25.708, lon: 39.285 },
  { slug: "yanbu", name: "ينبع", lat: 24.089, lon: 38.062 },
  { slug: "badr-hunayn", name: "بدر حنين", lat: 23.78, lon: 38.79 },
  { slug: "rabigh", name: "رابغ", lat: 22.797, lon: 39.032 },
  { slug: "khulais", name: "خليص", lat: 22.155, lon: 39.335 },
  { slug: "allith", name: "الليث", lat: 20.15, lon: 40.27 },
  { slug: "qunfudhah", name: "القنفذة", lat: 19.126, lon: 41.079 },
  { slug: "turabah", name: "تربة", lat: 21.21, lon: 41.63 },
  { slug: "khurmah", name: "الخرمة", lat: 21.91, lon: 42.05 },
  { slug: "ranyah", name: "رنية", lat: 21.26, lon: 42.85 },
  { slug: "albaha", name: "الباحة", lat: 20.013, lon: 41.468 },
  { slug: "baljurashi", name: "بلجرشي", lat: 19.86, lon: 41.56 },
  { slug: "bisha", name: "بيشة", lat: 20.0, lon: 42.605 },
  { slug: "namas", name: "النماص", lat: 19.12, lon: 42.13 },
  { slug: "abha", name: "أبها", lat: 18.216, lon: 42.505 },
  { slug: "khamis-mushait", name: "خميس مشيط", lat: 18.303, lon: 42.729 },
  { slug: "ahad-rafidah", name: "أحد رفيدة", lat: 18.2, lon: 42.84 },
  { slug: "muhayil", name: "محايل عسير", lat: 18.548, lon: 42.053 },
  { slug: "dhahran-aljanub", name: "ظهران الجنوب", lat: 17.66, lon: 43.51 },
  { slug: "najran", name: "نجران", lat: 17.493, lon: 44.13 },
  { slug: "sharurah", name: "شرورة", lat: 17.485, lon: 47.12 },
  { slug: "jazan", name: "جازان", lat: 16.889, lon: 42.551 },
  { slug: "sabya", name: "صبيا", lat: 17.15, lon: 42.625 },
  { slug: "abu-arish", name: "أبو عريش", lat: 16.969, lon: 42.832 },
  { slug: "samtah", name: "صامطة", lat: 16.596, lon: 42.944 },
  { slug: "arar", name: "عرعر", lat: 30.975, lon: 41.038 },
  { slug: "rafha", name: "رفحاء", lat: 29.62, lon: 43.49 },
  { slug: "turaif", name: "طريف", lat: 31.673, lon: 38.664 },
  { slug: "sakaka", name: "سكاكا", lat: 29.97, lon: 40.206 },
  { slug: "dumat-aljandal", name: "دومة الجندل", lat: 29.811, lon: 39.87 },
  { slug: "qurayyat", name: "القريات", lat: 31.332, lon: 37.343 },
  { slug: "tabarjal", name: "طبرجل", lat: 30.5, lon: 38.216 },
];

const UAE: PrayerCity[] = [
  { slug: "abu-dhabi", name: "أبوظبي", lat: 24.454, lon: 54.377 },
  { slug: "dubai", name: "دبي", lat: 25.205, lon: 55.271 },
  { slug: "sharjah", name: "الشارقة", lat: 25.346, lon: 55.421 },
  { slug: "ajman", name: "عجمان", lat: 25.405, lon: 55.514 },
  { slug: "umm-alquwain", name: "أم القيوين", lat: 25.565, lon: 55.555 },
  { slug: "ras-alkhaimah", name: "رأس الخيمة", lat: 25.79, lon: 55.943 },
  { slug: "fujairah", name: "الفجيرة", lat: 25.129, lon: 56.326 },
  { slug: "al-ain", name: "العين", lat: 24.207, lon: 55.745 },
  { slug: "khor-fakkan", name: "خورفكان", lat: 25.331, lon: 56.342 },
  { slug: "kalba", name: "كلباء", lat: 25.074, lon: 56.355 },
  { slug: "dibba-alfujairah", name: "دبا الفجيرة", lat: 25.592, lon: 56.262 },
  { slug: "dhaid", name: "الذيد", lat: 25.288, lon: 55.881 },
  { slug: "hatta", name: "حتا", lat: 24.8, lon: 56.125 },
  { slug: "madinat-zayed", name: "مدينة زايد", lat: 23.656, lon: 53.705 },
  { slug: "ruwais", name: "الرويس", lat: 24.11, lon: 52.73 },
];

export interface PrayerCountry {
  slug: string;
  name: string;
  /** The people's clock there. */
  zone: string;
  method: PrayerMethod;
  /** The city whose Ramadan is shown in full on the country's page. */
  main: string;
  /** How its times are worked out, for the reader. */
  how: string;
  cities: PrayerCity[];
}

export const PRAYER_COUNTRIES: PrayerCountry[] = [
  {
    slug: "egypt",
    name: "مصر",
    zone: "Africa/Cairo",
    main: "cairo",
    method: "Egyptian",
    how: "بطريقة الهيئة المصرية العامة للمساحة، وبالتوقيت المحلي شاملًا التوقيت الصيفي",
    cities: EGYPT,
  },
  {
    slug: "saudi",
    name: "السعودية",
    zone: "Asia/Riyadh",
    main: "riyadh",
    method: "UmmAlQura",
    how: "بطريقة تقويم أم القرى: الفجر حين تكون الشمس تحت الأفق بـ١٨٫٥ درجة، والعشاء بعد المغرب بساعة ونصف، وفي رمضان بساعتين",
    cities: SAUDI,
  },
  {
    slug: "uae",
    name: "الإمارات",
    zone: "Asia/Dubai",
    main: "dubai",
    method: "Dubai",
    how: "بالطريقة المعمول بها في الإمارات: الفجر والعشاء حين تكون الشمس تحت الأفق بـ١٨٫٢ درجة",
    cities: UAE,
  },
  {
    slug: "kuwait",
    name: "الكويت",
    zone: "Asia/Kuwait",
    main: "kuwait",
    method: "Kuwait",
    how: "بالطريقة المعمول بها في الكويت: الفجر حين تكون الشمس تحت الأفق بـ١٨ درجة، والعشاء بـ١٧٫٥ درجة",
    cities: [{ slug: "kuwait", name: "الكويت", lat: 29.376, lon: 47.977 }],
  },
  {
    slug: "qatar",
    name: "قطر",
    zone: "Asia/Qatar",
    main: "doha",
    method: "Qatar",
    how: "بالطريقة المعمول بها في قطر: الفجر حين تكون الشمس تحت الأفق بـ١٨ درجة، والعشاء بعد المغرب بساعة ونصف",
    cities: [{ slug: "doha", name: "الدوحة", lat: 25.286, lon: 51.533 }],
  },
];
export const PRAYER_CITIES: PrayerCity[] = PRAYER_COUNTRIES.flatMap((c) => c.cities);
const COUNTRY_OF = new Map(PRAYER_COUNTRIES.flatMap((c) => c.cities.map((x) => [x.slug, c] as const)));
/** The page with the Ramadan timetable of a country with several cities; one city's page has its own. */
export const ramadanPath = (country: PrayerCountry): string =>
  country.slug === "egypt" ? "/ar/prayer/ramadan" : `/ar/prayer/ramadan-${country.slug}`;
export const RAMADAN_COUNTRIES = PRAYER_COUNTRIES.filter((c) => c.cities.length > 1);
export const countryOf = (city: PrayerCity): PrayerCountry => COUNTRY_OF.get(city.slug)!;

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

/** The clock of each country, as people read it and as minutes to compare. */
const CLOCKS = new Map(
  PRAYER_COUNTRIES.map((c) => [
    c.slug,
    {
      read: new Intl.DateTimeFormat("ar-EG", { hour: "numeric", minute: "2-digit", timeZone: c.zone }),
      minutes: new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: c.zone }),
    },
  ]),
);
const clockOf = (city: PrayerCity) => CLOCKS.get(countryOf(city).slug)!;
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
  return timesAt(city, countryOf(city).method, local);
}

export function dayTimes(city: PrayerCity, date: Date): DayTimes {
  const t = timesOn(city, date);
  return Object.fromEntries(PRAYERS.map((p) => [p, clockOf(city).read.format(t[p])])) as DayTimes;
}

/** The earliest and the latest a prayer comes in the year, on the clock people use (summer time included). */
export function yearRange(city: PrayerCity, prayer: Prayer, year: number): { first: string; last: string } {
  const clock = clockOf(city);
  let first: { m: number; at: Date } | null = null;
  let last: { m: number; at: Date } | null = null;
  for (let d = day(year, 1, 1); d.getUTCFullYear() === year; d = addDays(d, 1)) {
    const at = timesOn(city, d)[prayer];
    const [h, min] = clock.minutes.format(at).split(":").map(Number) as [number, number];
    const m = h * 60 + min;
    if (!first || m < first.m) first = { m, at };
    if (!last || m > last.m) last = { m, at };
  }
  return { first: clock.read.format(first!.at), last: clock.read.format(last!.at) };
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
  return PRAYER_CITIES.filter((c) => c.slug !== city.slug)
    .map((c) => ({ c, d: distanceKm(city.lat, city.lon, c.lat, c.lon) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, count)
    .map((x) => x.c);
}
