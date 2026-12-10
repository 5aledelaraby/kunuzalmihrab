/**
 * "Tafsir" under each ayah, with a choice of tafsirs as on quran.com (api.quran.com tafsirs).
 * The chosen tafsir is remembered on this device. Text only: API HTML is rebuilt as paragraphs.
 */
import { htmlToBlocks, qget, renderBlocks } from "../lib/qcom";
import { stripTashkeel } from "../lib/text";

const TAFSIRS = [
  { id: 16, ar: "التفسير الميسّر", en: "Al-Muyassar (Arabic)" },
  { id: 91, ar: "تفسير السعدي", en: "Al-Sa'di (Arabic)" },
  { id: 14, ar: "تفسير ابن كثير", en: "Ibn Kathir (Arabic)" },
  { id: 15, ar: "تفسير الطبري", en: "Al-Tabari (Arabic)" },
  { id: 90, ar: "تفسير القرطبي", en: "Al-Qurtubi (Arabic)" },
  { id: 94, ar: "تفسير البغوي", en: "Al-Baghawi (Arabic)" },
  { id: 93, ar: "التفسير الوسيط (طنطاوي)", en: "Al-Wasit, Tantawi (Arabic)" },
  { id: 169, ar: "ابن كثير مختصر (بالإنجليزية)", en: "Ibn Kathir, abridged (English)" },
  { id: 168, ar: "معارف القرآن (بالإنجليزية)", en: "Ma'arif al-Qur'an (English)" },
  { id: 817, ar: "تذكير القرآن (بالإنجليزية)", en: "Tazkirul Quran (English)" },
] as const;
const ENGLISH = new Set([169, 168, 817]);
const KEY = "kunuz:v1:tafsir";

const chosen = (): number => {
  try {
    const v = Number(localStorage.getItem(KEY));
    if (TAFSIRS.some((t) => t.id === v)) return v;
  } catch {
    // fall through to the default
  }
  // Arabic pages already show al-Muyassar under each ayah, so the button opens al-Sa'di first.
  return document.documentElement.lang === "ar" ? 91 : 16;
};

async function load(box: HTMLElement, key: string, id: number) {
  const body = box.querySelector<HTMLElement>(".tafsir-body")!;
  const ar = document.documentElement.lang === "ar";
  body.dir = ENGLISH.has(id) ? "ltr" : "rtl";
  body.lang = ENGLISH.has(id) ? "en" : "ar";
  body.textContent = "…";
  try {
    const r = await qget<{ tafsir: { text: string } }>(`/tafsirs/${id}/by_ayah/${key}`);
    const blocks = htmlToBlocks(r.tafsir.text);
    if (blocks.length === 0)
      body.textContent = ar
        ? "لا يوجد تفسير لهذه الآية في هذا الكتاب."
        : "No tafsir for this ayah in this book.";
    else
      renderBlocks(
        body,
        ENGLISH.has(id) ? blocks : blocks.map((b) => ({ ...b, text: stripTashkeel(b.text) })),
      );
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
  for (const t of TAFSIRS) {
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
