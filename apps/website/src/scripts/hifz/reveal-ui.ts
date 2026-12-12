/**
 * «اكشف بالضغط» (hifz.astro [data-reveal]): the passage with words hidden (whole ayahs, a random
 * share, all but the first letter, all but the first word of each ayah), blank or as a light
 * shadow, in plain lines or in the look of the Madani Mushaf. One tap reveals a word (or its
 * ayah, if chosen), two quick taps reveal the ayah. Once an ayah is uncovered the reader rates it
 * (again, hard, good, easy) for the reviews; words revealed one by one are kept as peeks in the
 * mistakes' history.
 */
import { hiddenWords } from "./hide";
import { buildPassage, hiddenClass, hideOptions, type PWord } from "./passage";
import type { Ctx, Problem, SessionItem } from "./ui";
import { tx } from "./tx";

export function initReveal(c: Ctx) {
  const { ar } = c;
  const box = c.$("[data-reveal]");
  const textBox = c.$("[data-reveal-text]");
  const counts = c.$("[data-reveal-counts]");
  const rateBox = c.$("[data-reveal-rate]");
  const rateLabel = c.$("[data-reveal-rate-label]");
  let keys: string[] = [];
  let words: PWord[] = [];
  let ends: HTMLElement[] = [];
  let ratings = new Map<number, 0 | 1 | 2 | 3>();
  let peeked = new Set<number>();
  /** Ayahs uncovered, in the order they were. */
  let uncovered: number[] = [];
  /** The ayah the rating bar is for. */
  let rating = -1;
  let seed = 1;
  let opts = hideOptions(c, seed);
  let lastTap = { a: -1, t: 0 };

  const showCounts = () => {
    const hiddenLeft = words.filter((w) => w.hidden).length;
    counts.textContent = ar
      ? `قيّمت ${c.num(ratings.size)} من ${c.num(keys.length)} · كشفت ${c.num(peeked.size)} كلمة بالضغط · المخفي ${c.num(hiddenLeft)}`
      : tx(
          "Rated {0} of {1} · {2} words revealed by tapping · {3} hidden",
          ratings.size,
          keys.length,
          peeked.size,
          hiddenLeft,
        );
  };

  function setHidden(w: PWord, hidden: boolean) {
    w.hidden = hidden;
    w.el.classList.remove("is-masked", "is-shadow", "is-letter");
    if (hidden) w.el.classList.add(hiddenClass(opts.pattern, opts.style));
  }

  /** Shows the rating bar for an ayah (the first uncovered one not rated yet, by default). */
  function showRate(a?: number) {
    const next = a ?? uncovered.find((x) => !ratings.has(x)) ?? -1;
    rating = next;
    ends.forEach((e, i) => {
      e.classList.toggle("is-rating", i === next);
      e.classList.toggle("is-rated", ratings.has(i));
    });
    rateBox.hidden = next < 0;
    if (next < 0) return;
    const n = c.split(keys[next]!)[1];
    rateLabel.textContent = ar ? `كيف كان حفظك لآية ${c.num(n)}؟` : tx("How well did you know ayah {0}?", n);
    rateBox
      .querySelectorAll<HTMLButtonElement>("[data-q]")
      .forEach((b) => b.setAttribute("aria-pressed", String(ratings.get(next) === Number(b.dataset.q))));
  }

  const uncover = (a: number) => {
    if (!uncovered.includes(a)) uncovered.push(a);
  };

  function revealAyah(a: number) {
    for (const w of words) if (w.a === a && w.hidden) setHidden(w, false);
    uncover(a);
    showRate(ratings.has(a) ? undefined : a);
    showCounts();
  }

  function draw() {
    opts = hideOptions(c, seed);
    uncovered = [];
    for (let a = 0; a < keys.length; a++) {
      const ws = words.filter((w) => w.a === a);
      const mask = hiddenWords(ws.length, opts, a + 1);
      ws.forEach((w, k) => setHidden(w, mask[k]! && !(opts.hint && k === 0)));
      if (!ws.some((w) => w.hidden)) uncover(a);
    }
    textBox.classList.toggle("hz-no-numbers", !opts.numbers);
    showRate();
    showCounts();
  }

  async function open(ks: string[]) {
    keys = ks;
    seed = Math.floor(Math.random() * 1e9);
    opts = hideOptions(c, seed);
    ratings = new Map();
    peeked = new Set();
    ({ words, ends } = await buildPassage(c, textBox, keys, opts.pattern === "letter"));
    c.$("[data-reveal-ref]").textContent = `${c.label(keys)} — ${c.ayahsTxt(keys.length)}`;
    draw();
    box.hidden = false;
    box.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  textBox.addEventListener("click", (e) => {
    const t = (e.target as Element).closest<HTMLElement>("[data-a]");
    if (!t) return;
    const a = Number(t.dataset.a);
    // The ayah's end sign: rate it (again), or uncover it.
    if (t.classList.contains("hz-end")) {
      if (words.some((w) => w.a === a && w.hidden)) revealAyah(a);
      else showRate(a);
      return;
    }
    const now = Date.now();
    const double = lastTap.a === a && now - lastTap.t < 350;
    lastTap = { a, t: now };
    const w = words.find((x) => x.el === t.closest(".hz-w"));
    if (double || c.chip("hunit") === "ayah") {
      revealAyah(a);
      return;
    }
    if (w?.hidden) {
      setHidden(w, false);
      peeked.add(words.indexOf(w));
      if (!words.some((x) => x.a === a && x.hidden)) {
        uncover(a);
        showRate(ratings.has(a) ? undefined : a);
      }
      showCounts();
    } else if (w) void c.playWord(keys[a]!, w.w);
  });

  rateBox.querySelectorAll<HTMLButtonElement>("[data-q]").forEach((b) => {
    b.onclick = () => {
      if (rating < 0) return;
      ratings.set(rating, Number(b.dataset.q) as 0 | 1 | 2 | 3);
      showRate();
      showCounts();
    };
  });

  c.$<HTMLButtonElement>("[data-reveal-all]").onclick = () => {
    for (const w of words) if (w.hidden) setHidden(w, false);
    for (let a = 0; a < keys.length; a++) uncover(a);
    showRate();
    showCounts();
  };
  c.$<HTMLButtonElement>("[data-reveal-again]").onclick = () => {
    seed = Math.floor(Math.random() * 1e9);
    ratings.clear();
    peeked.clear();
    draw();
  };
  c.$<HTMLButtonElement>("[data-reveal-finish]").onclick = async () => {
    if (!ratings.size) {
      c.say(
        ar
          ? "قيّم الآيات أولًا: اكشف الآية ثم اختر «أعد» أو «صعب» أو «جيد» أو «سهل»."
          : tx("Rate the ayahs first: uncover an ayah, then choose «Again», «Hard», «Good» or «Easy»."),
      );
      showRate();
      return;
    }
    const items: SessionItem[] = [];
    for (const [a, q] of [...ratings].sort((x, y) => x[0] - y[0])) {
      const problems: Problem[] = words
        .map((w, i) => ({ w, i }))
        .filter(({ w, i }) => w.a === a && peeked.has(i))
        .map(({ w }) => ({ w: w.w, t: "peek" as const, word: w.text }));
      // «Hard» is still recalled (as in spaced repetition); only «forgot it» is a miss.
      items.push({ key: keys[a]!, ok: q >= 1, q, problems });
    }
    const data = { mode: "reveal", items, peeks: peeked.size };
    const saved = await c.saveSession(data);
    box.hidden = true;
    rateBox.hidden = true;
    c.showResult(data, saved);
  };
  // Changing an option redraws the passage at once.
  for (const g of ["hpat", "hpct", "hstyle", "look"])
    c.onChip(g, () => {
      if (box.hidden || !keys.length) return;
      if (g === "hpat" || g === "look") void open(keys);
      else draw();
    });
  c.$<HTMLInputElement>("[data-hide-numbers]").addEventListener("change", () => {
    if (!box.hidden) draw();
  });

  return {
    open,
    close() {
      box.hidden = true;
      rateBox.hidden = true;
    },
  };
}
