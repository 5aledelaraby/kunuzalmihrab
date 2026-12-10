/** Prayer times page: AlAdhan timings by location or city, remembered on this device. */
const KEY = "kunuz:v1:prayer";
const ORDER = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"] as const;
const NAMES: Record<string, Record<(typeof ORDER)[number], string>> = {
  ar: { Fajr: "الفجر", Sunrise: "الشروق", Dhuhr: "الظهر", Asr: "العصر", Maghrib: "المغرب", Isha: "العشاء" },
  en: { Fajr: "Fajr", Sunrise: "Sunrise", Dhuhr: "Dhuhr", Asr: "Asr", Maghrib: "Maghrib", Isha: "Isha" },
};
type Place = { lat: number; lng: number } | { city: string; country: string };
interface Saved {
  place: Place;
  method: number;
}
interface Day {
  timings: Record<string, string>;
  date: {
    hijri: {
      day: string;
      year: string;
      month: { ar: string; en: string };
      weekday: { ar: string; en: string };
    };
    readable: string;
  };
  meta: { timezone: string };
}

let timer: number | undefined;

function load(): Saved | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null") as Saved | null;
  } catch {
    return null;
  }
}
function save(s: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // not saved: fine
  }
}

async function fetchDay(s: Saved): Promise<Day> {
  const base = "https://api.aladhan.com/v1";
  const url =
    "lat" in s.place
      ? `${base}/timings?latitude=${s.place.lat}&longitude=${s.place.lng}&method=${s.method}`
      : `${base}/timingsByCity?city=${encodeURIComponent(s.place.city)}&country=${encodeURIComponent(s.place.country)}&method=${s.method}`;
  const res = await fetch(url);
  const body = (await res.json()) as { code: number; data: Day };
  if (!res.ok || body.code !== 200) throw new Error(`aladhan ${res.status}`);
  return body.data;
}

/** Minutes since midnight in the place's own time zone. */
function nowIn(tz: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .formatToParts(new Date())
    .reduce<Record<string, string>>((a, p) => ((a[p.type] = p.value), a), {});
  return Number(parts.hour) * 60 + Number(parts.minute);
}
const toMin = (hhmm: string) => {
  const [h, m] = hhmm.slice(0, 5).split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

function render(box: HTMLElement, day: Day, locale: string, L: Record<string, string>) {
  const names = NAMES[locale] ?? NAMES.en!;
  const h = day.date.hijri;
  const hijri = box.querySelector<HTMLElement>("[data-hijri]");
  if (hijri)
    hijri.textContent =
      locale === "ar"
        ? `${h.weekday.ar} ${h.day} ${h.month.ar} ${h.year} هـ`
        : `${h.weekday.en}, ${h.day} ${h.month.en} ${h.year} AH`;
  const list = box.querySelector<HTMLElement>("[data-times]");
  const next = box.querySelector<HTMLElement>("[data-next]");
  if (!list || !next) return;
  const tick = () => {
    const now = nowIn(day.meta.timezone);
    const upcoming = ORDER.find((k) => k !== "Sunrise" && toMin(day.timings[k] ?? "00:00") > now);
    list.replaceChildren(
      ...ORDER.map((k) => {
        const li = document.createElement("li");
        li.className = k === upcoming ? "is-next" : "";
        const n = document.createElement("span");
        n.textContent = names[k];
        const t = document.createElement("span");
        t.className = "t";
        t.textContent = (day.timings[k] ?? "").slice(0, 5);
        li.append(n, t);
        return li;
      }),
    );
    // After Isha: the next prayer is tomorrow's Fajr (today's time is a close guide).
    const target = upcoming ?? "Fajr";
    let diff = toMin(day.timings[target] ?? "00:00") - now;
    if (diff < 0) diff += 24 * 60;
    const hh = Math.floor(diff / 60);
    const mm = diff % 60;
    const span = locale === "ar" ? `${hh ? `${hh} س ` : ""}${mm} د` : `${hh ? `${hh} h ` : ""}${mm} min`;
    const tomorrow = upcoming ? "" : locale === "ar" ? " (غدًا)" : " (tomorrow)";
    next.textContent = `${L.next}: ${names[target]}${tomorrow} ${(day.timings[target] ?? "").slice(0, 5)} — ${L.in} ${span}`;
  };
  tick();
  window.clearInterval(timer);
  timer = window.setInterval(tick, 30_000);
}

async function show(box: HTMLElement, s: Saved) {
  const locale = box.dataset.locale ?? "ar";
  const L = JSON.parse(box.dataset.l ?? "{}") as Record<string, string>;
  const next = box.querySelector<HTMLElement>("[data-next]");
  if (next) next.textContent = L.loading ?? "";
  try {
    const day = await fetchDay(s);
    save(s);
    render(box, day, locale, L);
  } catch (err) {
    console.warn("[kunuz-al-mihrab] prayer times unavailable", err);
    if (next) next.textContent = L.failed ?? "";
  }
}

function init() {
  const box = document.querySelector<HTMLElement>("[data-prayer]");
  if (!box) return;
  const L = JSON.parse(box.dataset.l ?? "{}") as Record<string, string>;
  const method = box.querySelector<HTMLSelectElement>("[data-method]");
  const city = box.querySelector<HTMLInputElement>("[data-city]");
  const country = box.querySelector<HTMLInputElement>("[data-country]");
  const saved = load();
  if (method && saved) method.value = String(saved.method);
  if (saved && "city" in saved.place && city && country) {
    city.value = saved.place.city;
    country.value = saved.place.country;
  }
  const currentMethod = () => Number(method?.value ?? 5);
  box.querySelector("[data-locate]")?.addEventListener("click", () => {
    navigator.geolocation?.getCurrentPosition(
      (p) =>
        void show(box, {
          place: { lat: Number(p.coords.latitude.toFixed(4)), lng: Number(p.coords.longitude.toFixed(4)) },
          method: currentMethod(),
        }),
      () => {
        const next = box.querySelector<HTMLElement>("[data-next]");
        if (next) next.textContent = L.denied ?? "";
      },
      { timeout: 15_000 },
    );
  });
  const byCity = () => {
    if (!city?.value.trim() || !country?.value.trim()) return;
    void show(box, {
      place: { city: city.value.trim(), country: country.value.trim() },
      method: currentMethod(),
    });
  };
  box.querySelector("[data-show]")?.addEventListener("click", byCity);
  method?.addEventListener("change", () => {
    const s = load();
    if (s) void show(box, { ...s, method: currentMethod() });
  });
  if (saved) void show(box, saved);
}

document.addEventListener("astro:page-load", init);

export {};
