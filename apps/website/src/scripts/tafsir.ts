/**
 * "Tafsir" under each ayah, with a choice of tafsirs as on quran.com (api.quran.com tafsirs).
 * The chosen tafsir is remembered on this device. Text only: API HTML is rebuilt as paragraphs.
 */
import { htmlToBlocks, qget, renderBlocks } from "../lib/qcom";
import { stripTashkeel } from "../lib/text";

// lang: the tafsir's own language; tafsirs in the visitor's language come first in the list.
const TAFSIRS = [
  { id: 16, lang: "ar", ar: "التفسير الميسّر", en: "Al-Muyassar (Arabic)" },
  { id: 91, lang: "ar", ar: "تفسير السعدي", en: "Al-Sa'di (Arabic)" },
  { id: 14, lang: "ar", ar: "تفسير ابن كثير", en: "Ibn Kathir (Arabic)" },
  { id: 15, lang: "ar", ar: "تفسير الطبري", en: "Al-Tabari (Arabic)" },
  { id: 90, lang: "ar", ar: "تفسير القرطبي", en: "Al-Qurtubi (Arabic)" },
  { id: 94, lang: "ar", ar: "تفسير البغوي", en: "Al-Baghawi (Arabic)" },
  { id: 93, lang: "ar", ar: "التفسير الوسيط (طنطاوي)", en: "Al-Wasit, Tantawi (Arabic)" },
  { id: 169, lang: "en", ar: "ابن كثير مختصر (بالإنجليزية)", en: "Ibn Kathir, abridged (English)" },
  { id: 168, lang: "en", ar: "معارف القرآن (بالإنجليزية)", en: "Ma'arif al-Qur'an (English)" },
  { id: 817, lang: "en", ar: "تذكير القرآن (بالإنجليزية)", en: "Tazkirul Quran (English)" },
  { id: 160, lang: "ur", ar: "تفسير ابن كثير (بالأردية)", en: "تفسیر ابنِ کثیر (Urdu)" },
  { id: 164, lang: "bn", ar: "تفسير ابن كثير (بالبنغالية)", en: "তাফসীর ইবনে কাসীর (Bengali)" },
  { id: 166, lang: "bn", ar: "تفسير أبو بكر زكريا (بالبنغالية)", en: "তাফসীর আবু বকর যাকারিয়া (Bengali)" },
  { id: 170, lang: "ru", ar: "تفسير السعدي (بالروسية)", en: "Тафсир ас-Саади (Russian)" },
] as const;
const langOf = (id: number): string => TAFSIRS.find((t) => t.id === id)?.lang ?? "ar";
const KEY = "kunuz:v1:tafsir";

const chosen = (): number => {
  try {
    const v = Number(localStorage.getItem(KEY));
    if (TAFSIRS.some((t) => t.id === v)) return v;
  } catch {
    // fall through to the default
  }
  // Arabic pages already show al-Muyassar under each ayah, so the button opens al-Sa'di first;
  // other pages open a tafsir in the visitor's language when there is one, else in English.
  const page = document.documentElement.lang;
  if (page === "ar") return 91;
  return TAFSIRS.find((t) => t.lang === page)?.id ?? 169;
};

async function load(box: HTMLElement, key: string, id: number) {
  const body = box.querySelector<HTMLElement>(".tafsir-body")!;
  const ar = document.documentElement.lang === "ar";
  const lang = langOf(id);
  body.dir = lang === "ar" || lang === "ur" ? "rtl" : "ltr";
  body.lang = lang;
  body.textContent = "…";
  try {
    const r = await qget<{ tafsir: { text: string } }>(`/tafsirs/${id}/by_ayah/${key}`);
    const blocks = htmlToBlocks(r.tafsir.text);
    if (blocks.length === 0)
      body.textContent = ar
        ? "لا يوجد تفسير لهذه الآية في هذا الكتاب."
        : "No tafsir for this ayah in this book.";
    else
      renderBlocks(body, lang === "ar" ? blocks.map((b) => ({ ...b, text: stripTashkeel(b.text) })) : blocks);
  } catch (err) {
    console.warn("[kunuz-al-mihrab] tafsir unavailable", err);
    body.textContent = ar ? "تعذّر تحميل التفسير الآن." : "Tafsir could not be loaded.";
  }
}

document.addEventListener("click", (e) => {
  const btn = (e.target as Element | null)?.closest<HTMLButtonElement>("[data-tafsir]");
  if (!btn) return;
  const key = btn.dataset.tafsir ?? "";
  const ayah = btn.closest<HTMLElement>(".ayah");
  if (!/^\d+:\d+$/.test(key) || !ayah) return;
  const open = ayah.querySelector<HTMLElement>(".tafsir");
  if (open) {
    open.remove();
    btn.setAttribute("aria-expanded", "false");
    return;
  }
  const ar = document.documentElement.lang === "ar";
  const box = document.createElement("div");
  box.className = "tafsir";
  const select = document.createElement("select");
  select.className = "input tafsir-pick";
  select.setAttribute("aria-label", ar ? "اختر التفسير" : "Choose a tafsir");
  const current = chosen();
  const page = document.documentElement.lang;
  const own = TAFSIRS.filter((t) => t.lang === page && page !== "ar");
  for (const t of [...own, ...TAFSIRS.filter((t) => !own.includes(t))]) {
    const o = document.createElement("option");
    o.value = String(t.id);
    o.textContent = ar ? t.ar : t.en;
    o.selected = t.id === current;
    select.append(o);
  }
  const body = document.createElement("div");
  body.className = "tafsir-body";
  box.append(select, body);
  ayah.append(box);
  btn.setAttribute("aria-expanded", "true");
  select.onchange = () => {
    try {
      localStorage.setItem(KEY, select.value);
    } catch {
      // remembered for this page only
    }
    void load(box, key, Number(select.value));
  };
  void load(box, key, current);
});
