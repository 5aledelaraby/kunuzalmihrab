/**
 * Questions and answers about an ayah (Quran Foundation Q&A, through /qf/answers/…).
 * On a reading page the counts are read for the ayahs shown (30 at a time, the API's limit) and a
 * button appears only under ayahs that have questions. Answers are shown as plain text.
 */
import { htmlToBlocks, qget, renderBlocks } from "../lib/qcom";

interface Question {
  id: string;
  body: string;
  status?: string;
  answers: { id: string; body: string; answeredBy?: string; status?: string }[];
}

const ar = () => document.documentElement.lang === "ar";
const lang = () => (ar() ? "ar" : "en");

function ayahKeys(): { surah: number; ayahs: number[] }[] {
  const bySurah = new Map<number, number[]>();
  document.querySelectorAll<HTMLElement>(".ayah[id^='v']").forEach((el) => {
    const m = /^v(\d+)-(\d+)$/.exec(el.id);
    if (!m) return;
    const list = bySurah.get(Number(m[1])) ?? [];
    list.push(Number(m[2]));
    bySurah.set(Number(m[1]), list);
  });
  return [...bySurah].map(([surah, ayahs]) => ({ surah, ayahs: ayahs.sort((a, b) => a - b) }));
}

function addButton(key: string, total: number) {
  const [s, a] = key.split(":");
  const tools = document.querySelector<HTMLElement>(`#v${s}-${a} .ayah-tools`);
  if (!tools || tools.querySelector("[data-answers]")) return;
  const b = document.createElement("button");
  b.type = "button";
  b.className = "btn answers-btn";
  b.dataset.answers = key;
  b.setAttribute("aria-expanded", "false");
  b.textContent = `${ar() ? "أسئلة وأجوبة" : "Q&A"} (${total.toLocaleString(ar() ? "ar-EG" : "en")})`;
  tools.append(b);
}

async function counts() {
  for (const { surah, ayahs } of ayahKeys()) {
    for (let i = 0; i < ayahs.length; i += 30) {
      const from = ayahs[i]!;
      const to = ayahs[Math.min(i + 29, ayahs.length - 1)]!;
      try {
        const r = await qget<Record<string, { total: number }>>(
          `/answers/count_within_range?from=${surah}:${from}&to=${surah}:${to}&language=${lang()}`,
        );
        for (const [key, v] of Object.entries(r)) if (v?.total > 0) addButton(key, v.total);
      } catch {
        return; // Q&A unavailable: no buttons
      }
    }
  }
}

async function open(btn: HTMLButtonElement) {
  const key = btn.dataset.answers ?? "";
  const ayah = btn.closest<HTMLElement>(".ayah");
  if (!ayah) return;
  const shown = ayah.querySelector<HTMLElement>(".answers");
  if (shown) {
    shown.remove();
    btn.setAttribute("aria-expanded", "false");
    return;
  }
  const box = document.createElement("div");
  box.className = "answers tafsir";
  box.textContent = "…";
  ayah.append(box);
  btn.setAttribute("aria-expanded", "true");
  try {
    const r = await qget<{ questions: Question[] }>(
      `/answers/by_ayah/${key}?language=${lang()}&page=1&pageSize=10`,
    );
    const qs = (r.questions ?? []).filter((q) => q.answers?.some((x) => x.status !== "Draft"));
    box.replaceChildren();
    if (qs.length === 0) {
      box.textContent = ar() ? "لا توجد أسئلة منشورة لهذه الآية." : "No published questions for this ayah.";
      return;
    }
    for (const q of qs) {
      const item = document.createElement("details");
      item.className = "qa";
      const sum = document.createElement("summary");
      sum.textContent = q.body;
      item.append(sum);
      for (const a of q.answers.filter((x) => x.status !== "Draft")) {
        const body = document.createElement("div");
        body.className = "qa-answer";
        renderBlocks(body, htmlToBlocks(a.body));
        if (a.answeredBy) {
          const by = document.createElement("p");
          by.className = "qa-by";
          by.textContent = `— ${a.answeredBy}`;
          body.append(by);
        }
        item.append(body);
      }
      box.append(item);
    }
  } catch {
    box.textContent = ar() ? "تعذّر تحميل الأسئلة الآن." : "Questions could not be loaded.";
  }
}

document.addEventListener("click", (e) => {
  const btn = (e.target as Element | null)?.closest<HTMLButtonElement>("[data-answers]");
  if (btn) void open(btn);
});
document.addEventListener("astro:page-load", () => void counts());
