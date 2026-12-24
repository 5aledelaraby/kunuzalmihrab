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
import type { Ctx, Panel, Problem, SessionData, SessionItem } from "./ui";
import { tx } from "./tx";

export function initReveal(c: Ctx): Panel {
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
  /** Changes with every opening: what was still loading for the one before is dropped. */
  let turn = 0;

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

  /** Nothing of an earlier passage is left while the next one loads. */
  function clear() {
    words = [];
    ends = [];
    uncovered = [];
    ratings = new Map();
    peeked = new Set();
    rating = -1;
    rateBox.hidden = true;
  }

  async function open(ks: string[]) {
    const t = ++turn;
    keys = ks;
    seed = Math.floor(Math.random() * 1e9);
    clear();
    c.$("[data-reveal-ref]").textContent = `${c.label(keys)} — ${c.ayahsTxt(keys.length)}`;
    box.hidden = false;
    await build(t);
  }

  /** Fills the text in the look chosen; what was uncovered, revealed and rated stays. */
  async function build(t: number) {
    const shown = new Set(words.map((w, i) => (w.hidden ? -1 : i)).filter((i) => i >= 0));
    const before = words.length;
    opts = hideOptions(c, seed);
    const built = await buildPassage(c, textBox, keys, opts.pattern === "letter", () => t === turn);
    if (!built || t !== turn) return;
    ({ words, ends } = built);
    if (before !== words.length) {
      draw();
      return;
    }
    words.forEach((w, i) => setHidden(w, !shown.has(i)));
    showRate(rating >= 0 ? rating : undefined);
    showCounts();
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
  /** The ayahs rated so far. */
  function result(): SessionData | null {
    if (!ratings.size) return null;
    const items: SessionItem[] = [];
    for (const [a, q] of [...ratings].sort((x, y) => x[0] - y[0])) {
      const problems: Problem[] = words
        .map((w, i) => ({ w, i }))
        .filter(({ w, i }) => w.a === a && peeked.has(i))
        .map(({ w }) => ({ w: w.w, t: "peek" as const, word: w.text }));
      // «Hard» is still recalled (as in spaced repetition); only «forgot it» is a miss.
      items.push({ key: keys[a]!, ok: q >= 1, q, problems });
    }
    return { mode: "reveal", items, peeks: peeked.size };
  }
  function close() {
    turn++;
    box.hidden = true;
    keys = [];
    clear();
  }

  c.$<HTMLButtonElement>("[data-reveal-finish]").onclick = async () => {
    if (!keys.length) return;
    const data = result();
    if (!data) {
      c.say(
        ar
          ? "قيّم الآيات أولًا: اكشف الآية ثم اختر «نسيتها» أو «صعبة» أو «جيدة» أو «سهلة»."
          : tx("Rate the ayahs first: uncover an ayah, then choose «Forgot it», «Hard», «Good» or «Easy»."),
      );
      showRate();
      return;
    }
    close();
    await c.finished(data);
  };
  // Changing an option redraws the passage at once.
  for (const g of ["hpat", "hpct", "hstyle", "look"])
    c.onChip(g, () => {
      if (!keys.length) return;
      if (g === "look") void build(++turn);
      // Left for another way of reciting: what was uncovered stays as it was.
      else if (box.hidden) return;
      else if ((c.chip("hpat") === "letter") !== (opts.pattern === "letter")) {
        words = [];
        void build(++turn);
      } else draw();
    });
  c.$("[data-hide-numbers]").addEventListener("change", () =>
    textBox.classList.toggle("hz-no-numbers", !hideOptions(c, seed).numbers),
  );
  c.$("[data-hint-first]").addEventListener("change", () => {
    if (!box.hidden && keys.length) draw();
  });

  return {
    open,
    get holds() {
      return keys.length > 0;
    },
    show: () => void (box.hidden = false),
    leave: () => void (box.hidden = true),
    go: () => undefined,
    take() {
      const data = result();
      close();
      return data;
    },
  };
}
