/**
 * Word by word (as on quran.com): tapping a word of an ayah shows a small card with the word, its
 * meaning and reading in Latin letters (pages other than Arabic), and a button that plays the word
 * as recited. Data comes with the verse words (scripts/qcf-verses.ts); audio from Quran.com's CDN.
 */
import { ui } from "../lib/ui-text";
const AUDIO = "https://audio.qurancdn.com/";
let pop: HTMLDivElement | null = null;
let current: HTMLElement | null = null;
let audio: HTMLAudioElement | null = null;

function close() {
  pop?.remove();
  pop = null;
  current?.classList.remove("is-word");
  current = null;
}

function play(src: string) {
  audio?.pause();
  audio = new Audio(AUDIO + src);
  void audio.play().catch(() => undefined);
}

function open(w: HTMLElement) {
  close();
  current = w;
  w.classList.add("is-word");
  const ar = document.documentElement.lang === "ar";
  const d = w.dataset;
  pop = document.createElement("div");
  pop.className = "word-pop";
  pop.setAttribute("role", "dialog");
  const word = document.createElement("span");
  word.className = "wp-ar";
  word.lang = "ar";
  word.dir = "rtl";
  word.textContent = d.ar ?? "";
  pop.append(word);
  if (!ar && d.tr) {
    const tr = document.createElement("span");
    tr.className = "wp-tr";
    tr.textContent = d.tr;
    pop.append(tr);
  }
  if (!ar && d.tl) {
    const tl = document.createElement("span");
    tl.className = "wp-tl";
    tl.dir = "ltr";
    tl.textContent = d.tl;
    pop.append(tl);
  }
  if (d.au) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "wp-play";
    b.textContent = `▶ ${ui("word.listen")}`;
    b.onclick = (e) => {
      e.stopPropagation();
      play(d.au!);
    };
    pop.append(b);
  }
  document.body.append(pop);
  const r = w.getBoundingClientRect();
  const pw = pop.offsetWidth;
  const left = Math.min(Math.max(8, r.left + r.width / 2 - pw / 2), window.innerWidth - pw - 8);
  const above = r.top - pop.offsetHeight - 8 > 70;
  pop.style.left = `${left + window.scrollX}px`;
  pop.style.top = `${(above ? r.top - pop.offsetHeight - 8 : r.bottom + 8) + window.scrollY}px`;
}

document.addEventListener("click", (e) => {
  const el = e.target as Element | null;
  if (pop && el && pop.contains(el)) return;
  const w = el?.closest<HTMLElement>(".ayah-text.is-qcf .w");
  if (w && w !== current) open(w);
  else close();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") close();
});
window.addEventListener("resize", close);
document.addEventListener("astro:before-swap", close);
