/**
 * Verse-by-verse text in the Madani Mushaf font (QCF V2), as on quran.com: when an ayah comes near
 * the screen, its words are fetched for its mushaf page and drawn with that page's font, each word
 * a glyph exactly as printed, ending with the ornate ayah number. The plain Uthmani text stays in
 * the page (search engines, copying, offline) and is shown until the font is ready or if the
 * service cannot be reached. Words keep Quran Foundation's positions (follow-along uses them).
 */
import { pageFont, pageVerses, type QWord } from "../lib/qcf";

const byPage = new Map<number, Promise<Map<string, QWord[]>>>();

function wordsOf(page: number): Promise<Map<string, QWord[]>> {
  let p = byPage.get(page);
  if (!p) {
    p = pageVerses(page).then((vs) => new Map(vs.map((v) => [v.verse_key, v.words])));
    p.catch(() => byPage.delete(page));
    byPage.set(page, p);
  }
  return p;
}

async function draw(article: HTMLElement) {
  if (article.dataset.qcf) return;
  article.dataset.qcf = "loading";
  const key = article.dataset.verse ?? "";
  const page = Number(article.dataset.page);
  const box = article.querySelector<HTMLElement>('.ayah-text[data-script="uthmani"]');
  const t = box?.querySelector<HTMLElement>(".t");
  if (!box || !t || !page) return;
  let words: QWord[] | undefined;
  try {
    words = (await wordsOf(page)).get(key);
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
