/**
 * Tajweed lessons (pages/[locale]/tajweed): live examples from the Quran and the «name the rule»
 * exercise. The ayahs come from Quran Foundation in their tajweed colours (only the ayah and word
 * of each example are kept on the site, data/tajweed/examples.json); tapping the marked word plays
 * that word as recited (Quran Foundation's word audio). The exercise only asks which rule a
 * coloured part of the Quran text carries; it does not listen to or judge anyone's recitation.
 */
import { WBW_AUDIO } from "../lib/qcom";
import { KEYS, read, write } from "../lib/storage";
import { tajweedHtml } from "./hifz/tajweed";

type Ex = [string, number];
interface Names {
  [rule: string]: { ar: string; en: string; dAr: string; dEn: string };
}

const ar = () => document.documentElement.lang === "ar";
const num = (n: number) => (ar() ? n.toLocaleString("ar-EG") : String(n));
let audio: HTMLAudioElement | null = null;

function playWord(key: string, index: number) {
  const [s, a] = key.split(":").map(Number) as [number, number];
  const p = (n: number) => String(n).padStart(3, "0");
  audio?.pause();
  audio = new Audio(`${WBW_AUDIO}wbw/${p(s)}_${p(a)}_${p(index + 1)}.mp3`);
  void audio.play().catch(() => undefined);
}

type Seg = [text: string, rule: string | null];
const ALIAS: Record<string, string> = { ikhfa: "ikhafa", ikhfa_shafawi: "ikhafa_shafawi" };

/**
 * The ayah's words, each as coloured parts. A rule's colour can run across a space (the end of one
 * word and the start of the next): it then belongs to both. Same split as tools/tajweed, so the
 * word numbers in data/tajweed/examples.json match.
 */
function wordsOf(html: string): Seg[][] {
  const clean = html.replace(/<span class=end>[^<]*<\/span>/g, "");
  const words: Seg[][] = [];
  let cur: Seg[] = [];
  for (const m of clean.matchAll(/<(\w+) class=([a-z_]+)>(.*?)<\/\1>|([^<]+)/g)) {
    const rule = m[2] ? (ALIAS[m[2]] ?? m[2]) : null;
    for (const part of (m[2] ? m[3]! : m[4]!).split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        if (cur.length) words.push(cur);
        cur = [];
      } else cur.push([part, rule]);
    }
  }
  if (cur.length) words.push(cur);
  return words.filter((w) =>
    w
      .map((x) => x[0])
      .join("")
      .replace(/[ۖ-ۭ\s]/g, ""),
  );
}

function segNodes(w: Seg[], rule?: string): Node[] {
  return w.map(([t, r]) => {
    if (!r) return document.createTextNode(t);
    const span = document.createElement("span");
    span.className = `tj-${r}${rule && r === rule ? " tl-part" : ""}`;
    span.textContent = t;
    return span;
  });
}

/** The ayah in its tajweed colours, the example word marked (and, if given, the rule's part in it). */
async function ayahView(key: string, index: number, rule?: string): Promise<HTMLElement | null> {
  const html = await tajweedHtml(key);
  if (!html) return null;
  const words = wordsOf(html);
  if (!words[index]) return null;
  const p = document.createElement("p");
  p.className = "tl-ayah";
  p.lang = "ar";
  p.dir = "rtl";
  words.forEach((w, i) => {
    if (i) p.append(" ");
    if (i !== index) return p.append(...segNodes(w));
    const b = document.createElement("button");
    b.type = "button";
    b.className = "tl-word";
    b.title = ar() ? "استمع للكلمة" : "Listen to the word";
    b.append(...segNodes(w, rule));
    b.addEventListener("click", () => playWord(key, index));
    p.append(b);
  });
  return p;
}

const loadFailed = () =>
  ar() ? "تعذّر تحميل الآيات الآن. حاول بعد قليل." : "The ayahs could not be loaded now. Try again shortly.";

function refLink(key: string, names: Record<string, string>): HTMLAnchorElement {
  const [s, a] = key.split(":").map(Number) as [number, number];
  const l = document.createElement("a");
  l.className = "tl-ref";
  l.href = `/${ar() ? "ar" : "en"}/quran/${s}#v${s}-${a}`;
  l.textContent = ar() ? `${names[s] ?? ""} · ${num(a)}` : `${s}:${a}`;
  return l;
}

async function fillExamples(box: HTMLElement) {
  const items = JSON.parse(box.dataset.items ?? "[]") as Ex[];
  const names = JSON.parse(
    box.closest<HTMLElement>("[data-surah-names]")?.dataset.surahNames ?? "{}",
  ) as Record<string, string>;
  const list = box.querySelector<HTMLElement>("[data-list]")!;
  const more = box.querySelector<HTMLButtonElement>("[data-more]");
  let shown = 0;
  const wait = box.querySelector<HTMLElement>("[data-wait]");
  const add = async (n: number) => {
    if (more) more.disabled = true;
    const next = items.slice(shown, shown + n);
    shown += next.length;
    for (const [key, i] of next) {
      const v = await ayahView(key, i, box.dataset.rule);
      if (!v) continue;
      const li = document.createElement("li");
      li.className = "tl-ex";
      const play = document.createElement("button");
      play.type = "button";
      play.className = "tl-play";
      play.dataset.playAyah = key;
      play.setAttribute("aria-label", ar() ? "استمع للآية" : "Listen to the ayah");
      play.textContent = "▶";
      li.append(v, refLink(key, names), play);
      list.append(li);
    }
    if (more) {
      more.disabled = false;
      more.hidden = shown >= items.length;
    }
    if (!wait) return;
    // Nothing came (no connection): say so, and leave the button to try the next ones.
    wait.hidden = list.childElementCount > 0;
    wait.textContent = loadFailed();
  };
  more?.addEventListener("click", () => void add(4));
  await add(4);
}

function practice(root: HTMLElement) {
  const pool = JSON.parse(root.dataset.pool ?? "{}") as Record<string, Ex[]>;
  const groups = JSON.parse(root.dataset.groups ?? "{}") as Record<string, string[]>;
  const names = JSON.parse(root.dataset.names ?? "{}") as Names;
  const surahNames = JSON.parse(root.dataset.surahNames ?? "{}") as Record<string, string>;
  const pick = root.querySelector<HTMLSelectElement>("[data-pick]")!;
  const q = root.querySelector<HTMLElement>("[data-q]")!;
  const scoreEl = root.querySelector<HTMLElement>("[data-score]")!;
  const lesson = new URLSearchParams(location.search).get("lesson");
  if (lesson && groups[lesson]) pick.value = lesson;
  let score = read<{ right: number; total: number }>(KEYS.tajweedQuiz, { right: 0, total: 0 });
  const showScore = () => {
    scoreEl.textContent = score.total
      ? ar()
        ? `إجاباتك الصحيحة: ${num(score.right)} من ${num(score.total)}`
        : `Correct answers: ${score.right} of ${score.total}`
      : "";
  };
  const label = (r: string) => (ar() ? names[r]?.ar : names[r]?.en) ?? r;
  const shuffle = <T>(a: T[]) =>
    a
      .map((x) => [Math.random(), x] as const)
      .sort((x, y) => x[0] - y[0])
      .map((x) => x[1]);

  let asked = 0; // another lesson chosen while an ayah is on its way: only the last one is shown
  async function ask(tries = 0, mine = ++asked): Promise<void> {
    const rules = (groups[pick.value] ?? Object.keys(pool)).filter((r) => pool[r]?.length);
    const all = Object.keys(pool).filter((r) => pool[r]?.length);
    const rule = rules[Math.floor(Math.random() * rules.length)]!;
    const list = pool[rule]!;
    const [key, i] = list[Math.floor(Math.random() * list.length)]!;
    q.replaceChildren(Object.assign(document.createElement("p"), { className: "muted", textContent: "…" }));
    const view = await ayahView(key, i, rule);
    if (mine !== asked) return;
    if (!view) {
      if (tries < 5) return ask(tries + 1, mine);
      q.replaceChildren(
        Object.assign(document.createElement("p"), {
          className: "muted",
          textContent: loadFailed(),
        }),
      );
      return;
    }
    // Two to four choices: the answer and others from the same lesson first, then from the rest.
    const others = shuffle(rules.filter((r) => r !== rule));
    const extra = shuffle(all.filter((r) => r !== rule && !others.includes(r)));
    const choices = shuffle([rule, ...[...others, ...extra].slice(0, 3)]);
    const h = document.createElement("p");
    h.className = "tl-q";
    h.textContent = ar()
      ? "ما حكم التجويد في الجزء الملوّن من الكلمة المحددة؟"
      : "Which tajweed rule is in the coloured part of the marked word?";
    const opts = document.createElement("div");
    opts.className = "tl-opts";
    const out = document.createElement("div");
    out.className = "tl-out";
    out.setAttribute("aria-live", "polite");
    for (const c of choices) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn tl-opt";
      b.textContent = label(c);
      b.addEventListener("click", () => {
        opts.querySelectorAll("button").forEach((x) => {
          x.disabled = true;
          if (x.textContent === label(rule)) x.classList.add("is-right");
        });
        const ok = c === rule;
        if (!ok) b.classList.add("is-wrong");
        score = { right: score.right + (ok ? 1 : 0), total: score.total + 1 };
        write(KEYS.tajweedQuiz, score);
        showScore();
        const d = names[rule];
        const verdict = document.createElement("strong");
        verdict.textContent = ok ? (ar() ? "أحسنت!" : "Well done!") : ar() ? "ليست هذه." : "Not this one.";
        const why = document.createElement("p");
        why.textContent = `${label(rule)}: ${(ar() ? d?.dAr : d?.dEn) ?? ""}`;
        const next = document.createElement("button");
        next.type = "button";
        next.className = "btn btn-primary";
        next.textContent = ar() ? "السؤال التالي" : "Next question";
        next.addEventListener("click", () => void ask());
        out.replaceChildren(verdict, why, next);
        next.focus();
      });
      opts.append(b);
    }
    q.replaceChildren(h, view, refLink(key, surahNames), opts, out);
  }
  pick.addEventListener("change", () => void ask());
  root.querySelector("[data-reset]")?.addEventListener("click", () => {
    score = { right: 0, total: 0 };
    write(KEYS.tajweedQuiz, score);
    showScore();
  });
  showScore();
  void ask();
}

function init() {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries)
        if (e.isIntersecting) {
          io.unobserve(e.target);
          void fillExamples(e.target as HTMLElement);
        }
    },
    { rootMargin: "400px 0px" },
  );
  document.querySelectorAll<HTMLElement>("[data-tl-examples]").forEach((b) => io.observe(b));
  const p = document.querySelector<HTMLElement>("[data-tl-practice]");
  if (p) practice(p);
}

document.addEventListener("astro:page-load", init);
