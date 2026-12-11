/**
 * Verse-by-verse text in the Madani Mushaf font (QCF V2), as on quran.com: when an ayah comes near
 * the screen, its words are fetched (50 ayahs per request) and drawn with its page's font, each word
 * a glyph exactly as printed, ending with the ornate ayah number. The plain Uthmani text stays in
 * the page (search engines, copying, offline) and is shown until the font is ready or if the
 * service cannot be reached. Words keep Quran Foundation's positions (follow-along uses them).
 */
import { chapterVerses, pageFont, type QWord } from "../lib/qcf";

/** Words are asked for 50 ayahs of a surah at a time (one request instead of one per page). */
const byChunk = new Map<string, Promise<Map<string, QWord[]>>>();

function wordsOf(surah: number, ayah: number): Promise<Map<string, QWord[]>> {
  const chunk = Math.ceil(ayah / 50);
  const key = `${surah}:${chunk}`;
  let p = byChunk.get(key);
  if (!p) {
    // Word meanings come in the page's language (Arabic pages get the words and their audio only).
    const lang = document.documentElement.lang || "en";
    p = chapterVerses(surah, chunk, lang === "ar" ? "en" : lang).then(
      (vs) => new Map(vs.map((v) => [v.verse_key, v.words])),
    );
    p.catch(() => byChunk.delete(key));
    byChunk.set(key, p);
  }
  return p;
}

async function draw(article: HTMLElement) {
  if (article.dataset.qcf) return;
  article.dataset.qcf = "loading";
  const key = article.dataset.verse ?? "";
  const [surah, ayah] = key.split(":").map(Number) as [number, number];
  const box = article.querySelector<HTMLElement>('.ayah-text[data-script="uthmani"]');
  const t = box?.querySelector<HTMLElement>(".t");
  if (!box || !t || !surah || !ayah) return;
  let words: QWord[] | undefined;
  try {
    words = (await wordsOf(surah, ayah)).get(key);
  } catch {
    delete article.dataset.qcf;
    return;
  }
  if (!words?.length) return;
  const pages = [...new Set(words.map((w) => w.page_number))];
  const ok = await Promise.all(pages.map(pageFont));
  if (ok.includes(false)) {
    delete article.dataset.qcf;
    return;
  }
  t.dataset.text ??= t.textContent ?? "";
  const frag = document.createDocumentFragment();
  let n = 0;
  for (const w of words) {
    const span = document.createElement("span");
    span.style.fontFamily = `qcf-p${w.page_number}`;
    span.textContent = w.code_v2;
    if (w.char_type_name === "end") span.className = "qend";
    else {
      span.className = "w";
      span.dataset.w = String(w.position);
      span.dataset.ar = w.text_qpc_hafs;
      if (w.translation?.text) span.dataset.tr = w.translation.text;
      if (w.transliteration?.text) span.dataset.tl = w.transliteration.text;
      if (w.audio_url) span.dataset.au = w.audio_url;
      n++;
    }
    frag.append(span, " ");
  }
  t.replaceChildren(frag);
  t.dataset.words = String(n); // follow-along: words are already wrapped
  t.setAttribute("aria-label", t.dataset.text);
  box.classList.add("is-qcf");
  article.dataset.qcf = "done";
}

let io: IntersectionObserver | null = null;

function init() {
  io?.disconnect();
  const items = document.querySelectorAll<HTMLElement>("article.ayah[data-page]");
  if (items.length === 0) return;
  io = new IntersectionObserver(
    (entries) => {
      for (const e of entries)
        if (e.isIntersecting) {
          io?.unobserve(e.target);
          void draw(e.target as HTMLElement);
        }
    },
    { rootMargin: "1500px 0px" },
  );
  items.forEach((el) => io?.observe(el));
}

document.addEventListener("astro:page-load", init);
