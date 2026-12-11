/**
 * Reading extras modelled on quran.com (data from api.quran.com, see lib/qcom.ts):
 * more translations under each ayah, word-by-word with tap-to-hear, tajweed colours and the
 * surah information panel. Choices are remembered on this device. The page stays fully readable
 * without any of this.
 */
import {
  WBW_AUDIO,
  htmlToBlocks,
  qget,
  renderBlocks,
  surahVerses,
  tajweedNodes,
  type QTranslation,
  type QVerse,
} from "../lib/qcom";

interface Prefs {
  translations: number[];
  wbw: boolean;
  tajweed: boolean;
}
const KEY = "kunuz:v1:qcom";
/** Default translation for each interface language (Arabic and English have theirs in the page). */
const LOCALE_TRANSLATION: Record<string, number> = {
  fr: 31,
  es: 83,
  id: 33,
  tr: 77,
  ur: 54,
  bn: 161,
  fa: 29,
  ms: 39,
  ru: 79,
  zh: 56,
  pt: 43,
  it: 153,
  nl: 144,
  sq: 89,
  th: 51,
  sw: 793,
  vi: 220,
};
const read = (): Prefs => {
  // Each language opens with its own translation of the meanings (Quran Foundation ids).
  const lang = document.documentElement.lang;
  const own = LOCALE_TRANSLATION[lang];
  try {
    return {
      translations: own ? [own] : [],
      wbw: false,
      tajweed: false,
      ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Prefs>),
    };
  } catch {
    return { translations: own ? [own] : [], wbw: false, tajweed: false };
  }
};
const save = (p: Prefs) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // kept for this visit only
  }
};

let names = new Map<number, string>();
let audio: HTMLAudioElement | null = null;

function plain(html: string): string {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  doc.querySelectorAll("sup").forEach((s) => s.remove());
  return (doc.body.textContent ?? "").replace(/\s+/g, " ").trim();
}

function surahsOnPage(): number[] {
  const set = new Set<number>();
  document.querySelectorAll<HTMLElement>("article.ayah[data-verse]").forEach((a) => {
    const s = Number(a.dataset.verse?.split(":")[0]);
    if (s) set.add(s);
  });
  return [...set];
}

function paintVerse(v: QVerse, p: Prefs, wordLabel: string) {
  const article = document.querySelector<HTMLElement>(`article.ayah[data-verse="${v.verse_key}"]`);
  if (!article) return;
  article.querySelectorAll(".qc-tr,.qc-tajweed,.qc-wbw").forEach((e) => e.remove());
  const anchor =
    article.querySelector<HTMLElement>(".ayah-translation") ??
    article.querySelector<HTMLElement>(".ayah-text:last-of-type");

  if (p.tajweed && v.text_uthmani_tajweed) {
    const el = document.createElement("p");
    el.className = "qc-tajweed";
    el.lang = "ar";
    el.dir = "rtl";
    el.append(...tajweedNodes(v.text_uthmani_tajweed));
    article.querySelector(".ayah-text")?.before(el);
  }
  article.classList.toggle("show-tajweed", p.tajweed && !!v.text_uthmani_tajweed && !p.wbw);

  if (p.wbw && v.words?.length) {
    const box = document.createElement("div");
    box.className = "qc-wbw";
    box.lang = "ar";
    box.dir = "rtl";
    for (const w of v.words) {
      if (w.char_type_name !== "word") continue;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "qc-word";
      b.title = wordLabel;
      const ar = document.createElement("span");
      ar.className = "w";
      ar.textContent = w.text_uthmani;
      const tr = document.createElement("span");
      tr.className = "g";
      tr.lang = "en";
      tr.dir = "ltr";
      tr.textContent = w.translation?.text ?? "";
      const tl = document.createElement("span");
      tl.className = "t";
      tl.lang = "en";
      tl.dir = "ltr";
      tl.textContent = w.transliteration?.text ?? "";
      b.append(ar, tl, tr);
      if (w.audio_url) b.dataset.audio = `${WBW_AUDIO}${w.audio_url}`;
      box.append(b);
    }
    article.querySelector(".ayah-text")?.before(box);
  }
  article.classList.toggle("show-wbw", p.wbw && !!v.words?.length);

  let after: Element | null = anchor;
  for (const t of v.translations ?? []) {
    const el = document.createElement("div");
    el.className = "qc-tr";
    el.dir = "auto";
    const text = document.createElement("p");
    text.textContent = plain(t.text);
    const by = document.createElement("p");
    by.className = "by";
    by.textContent = names.get(t.resource_id) ?? "";
    el.append(text, by);
    if (after) after.after(el);
    else article.append(el);
    after = el;
  }
}

async function apply() {
  const p = read();
  document.querySelectorAll<HTMLButtonElement>("[data-qc-toggle]").forEach((b) => {
    b.setAttribute("aria-pressed", String(Boolean(p[b.dataset.qcToggle as "wbw" | "tajweed"])));
  });
  document.documentElement.classList.toggle("tajweed-on", p.tajweed && !p.wbw);
  const any = p.translations.length > 0 || p.wbw || p.tajweed;
  if (!any) {
    document.querySelectorAll(".qc-tr,.qc-tajweed,.qc-wbw").forEach((e) => e.remove());
    document
      .querySelectorAll(".show-tajweed,.show-wbw")
      .forEach((e) => e.classList.remove("show-tajweed", "show-wbw"));
    return;
  }
  const status = document.querySelector<HTMLElement>("[data-qc-status]");
  const label = status?.dataset.word ?? "";
  if (status) status.textContent = status.dataset.loading ?? "";
  try {
    if (p.translations.length && names.size === 0) await loadNames();
    for (const s of surahsOnPage()) {
      const verses = await surahVerses(s, { translations: p.translations, words: p.wbw, tajweed: p.tajweed });
      verses.forEach((v) => paintVerse(v, p, label));
    }
    if (status) status.textContent = "";
  } catch (err) {
    console.warn("[kunuz-al-mihrab] quran.com extras unavailable", err);
    if (status) status.textContent = status.dataset.failed ?? "";
  }
}

async function loadNames(): Promise<QTranslation[]> {
  const r = await qget<{ translations: QTranslation[] }>("/resources/translations");
  names = new Map(r.translations.map((t) => [t.id, t.name]));
  return r.translations;
}

async function fillTranslations(box: HTMLElement) {
  if (box.dataset.loaded) return;
  box.dataset.loaded = "1";
  const list = await loadNames();
  const order = (l: string) => (l === "english" ? 0 : 1);
  const byLang = new Map<string, QTranslation[]>();
  for (const t of list) byLang.set(t.language_name, [...(byLang.get(t.language_name) ?? []), t]);
  const langs = [...byLang.keys()].sort((a, b) => order(a) - order(b) || a.localeCompare(b));
  const chosen = new Set(read().translations);
  const frag = document.createDocumentFragment();
  for (const lang of langs) {
    const fs = document.createElement("fieldset");
    const lg = document.createElement("legend");
    lg.textContent = lang;
    fs.append(lg);
    for (const t of byLang.get(lang) ?? []) {
      const l = document.createElement("label");
      const c = document.createElement("input");
      c.type = "checkbox";
      c.value = String(t.id);
      c.checked = chosen.has(t.id);
      l.append(c, ` ${t.name}`);
      fs.append(l);
    }
    frag.append(fs);
  }
  box.replaceChildren(frag);
  box.addEventListener("change", () => {
    const ids = [...box.querySelectorAll<HTMLInputElement>("input:checked")]
      .map((c) => Number(c.value))
      .slice(0, 5);
    save({ ...read(), translations: ids });
    void apply();
  });
}

async function showInfo(btn: HTMLButtonElement) {
  const box = document.querySelector<HTMLElement>("[data-qc-info-box]");
  if (!box) return;
  if (!box.hidden) {
    box.hidden = true;
    btn.setAttribute("aria-expanded", "false");
    return;
  }
  box.hidden = false;
  btn.setAttribute("aria-expanded", "true");
  if (box.dataset.loaded) return;
  const body = box.querySelector<HTMLElement>("[data-body]")!;
  try {
    const r = await qget<{ chapter_info: { text: string; source: string } }>(
      `/chapters/${btn.dataset.qcInfo}/info?language=${document.documentElement.lang === "ar" ? "ar" : "en"}`,
    );
    renderBlocks(body, htmlToBlocks(r.chapter_info.text));
    const src = document.createElement("p");
    src.className = "muted small";
    src.textContent = r.chapter_info.source;
    body.append(src);
    box.dataset.loaded = "1";
  } catch (err) {
    console.warn("[kunuz-al-mihrab] surah info unavailable", err);
    body.textContent = box.dataset.failed ?? "";
  }
}

document.addEventListener("click", (e) => {
  const target = e.target as Element | null;
  const word = target?.closest<HTMLButtonElement>(".qc-word[data-audio]");
  if (word) {
    audio?.pause();
    audio = new Audio(word.dataset.audio);
    void audio.play().catch(() => undefined);
    return;
  }
  const toggle = target?.closest<HTMLButtonElement>("[data-qc-toggle]");
  if (toggle) {
    const k = toggle.dataset.qcToggle as "wbw" | "tajweed";
    const p = read();
    save({ ...p, [k]: !p[k] });
    void apply();
    return;
  }
  const info = target?.closest<HTMLButtonElement>("[data-qc-info]");
  if (info) void showInfo(info);
});

document.addEventListener(
  "toggle",
  (e) => {
    const d = e.target as HTMLElement;
    // The translations list sits open inside the settings sheet: fill it when either opens.
    if (
      d.matches?.("details[data-qc-translations], details[data-settings]") &&
      (d as HTMLDetailsElement).open
    ) {
      const box = d.querySelector<HTMLElement>("[data-qc-translations] [data-list], [data-list]");
      if (box) void fillTranslations(box);
    }
  },
  true,
);

document.addEventListener("astro:page-load", () => {
  if (document.querySelector("article.ayah[data-verse]")) void apply();
});
