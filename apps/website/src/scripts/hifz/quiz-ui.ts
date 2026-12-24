/**
 * «تمارين» (hifz.astro [data-quiz]): questions on the passage, one at a time (quiz.ts), with the
 * wrong answers taken from the ayahs that resemble it. Each answer is marked at once with the right
 * one, and the ayah is shown in full. Practice only: the reviews' dates do not move.
 */
import { makeQuiz, sameOrder, type Question, type QuizKind } from "./quiz";
import { keyIndex, similarTo } from "./similar";
import type { Ctx, Panel, SessionData, SessionItem } from "./ui";
import { tx } from "./tx";

export function initQuiz(c: Ctx): Panel {
  const { ar, T } = c;
  const box = c.$("[data-quiz]");
  const kindEl = c.$("[data-quiz-kind]");
  const promptEl = c.$("[data-quiz-prompt]");
  const builtEl = c.$("[data-quiz-built]");
  const optionsEl = c.$("[data-quiz-options]");
  const feedback = c.$("[data-quiz-feedback]");
  const progress = c.$("[data-quiz-progress]");
  const checkBtn = c.$<HTMLButtonElement>("[data-quiz-check]");
  const nextBtn = c.$<HTMLButtonElement>("[data-quiz-next]");
  const ki = keyIndex(Array.from({ length: 114 }, (_, i) => c.countOf(i + 1)));
  const kindName: Record<QuizKind, string> = {
    "next-words": T.quizNextWords ?? "",
    "next-ayah": T.quizNextAyah ?? "",
    "missing-word": T.quizMissing ?? "",
    order: T.quizOrder ?? "",
    "which-surah": T.quizSurah ?? "",
  };
  let keys: string[] = [];
  let qs: Question[] = [];
  let at = 0;
  let answered = false;
  let tapped: number[] = [];
  const results: { q: Question; ok: boolean; chosen: string }[] = [];
  /** Changes with every opening: what was still loading for the one before is dropped. */
  let turn = 0;

  const refOf = (k: string) => {
    const [s, a] = c.split(k);
    return ar ? `${c.surahName(s)} ${c.num(a)}` : `${c.surahName(s)} ${a}`;
  };
  const right = () => results.filter((r) => r.ok).length;
  const showProgress = () => {
    progress.textContent = ar
      ? `سؤال ${c.num(Math.min(at + 1, qs.length))} من ${c.num(qs.length)} · الصحيح ${c.num(right())}`
      : tx("Question {0} of {1} · {2} right", Math.min(at + 1, qs.length), qs.length, right());
  };

  function words(ws: string[], blank?: number) {
    promptEl.replaceChildren(
      ...ws.flatMap((w, i) => [i === blank ? c.el("span", "hz-blank", "……") : c.el("span", "", w), " "]),
    );
  }

  function show() {
    const q = qs[at]!;
    answered = false;
    tapped = [];
    feedback.textContent = "";
    feedback.className = "hz-quiz-feedback";
    nextBtn.hidden = true;
    checkBtn.hidden = true;
    builtEl.hidden = q.kind !== "order";
    builtEl.replaceChildren();
    kindEl.textContent = kindName[q.kind];
    // Where the question is from (not for «which surah», where that is the answer).
    const [s, a] = c.split(q.key);
    c.$("[data-quiz-ref]").textContent =
      q.kind === "which-surah"
        ? `${c.label(keys)}`
        : q.kind === "next-ayah"
          ? refOf(`${s}:${a - 1}`)
          : refOf(q.key);
    words(q.prompt, q.blank);
    promptEl.hidden = !q.prompt.length;
    optionsEl.classList.toggle("is-order", q.kind === "order");
    optionsEl.replaceChildren(
      ...q.options.map((o, i) => {
        const b = c.el("button", "btn hz-quiz-option", o) as HTMLButtonElement;
        b.type = "button";
        b.onclick = () => (q.kind === "order" ? tap(i, b) : choose(i));
        return b;
      }),
    );
    showProgress();
  }

  function tap(i: number, b: HTMLButtonElement) {
    if (answered) return;
    const q = qs[at]!;
    tapped.push(i);
    b.disabled = true;
    const w = c.el("button", "btn hz-quiz-tapped", q.options[i]!) as HTMLButtonElement;
    w.type = "button";
    // Tapping a placed word puts it back.
    w.onclick = () => {
      if (answered) return;
      tapped = tapped.filter((x) => x !== i);
      w.remove();
      b.disabled = false;
      checkBtn.hidden = true;
    };
    builtEl.append(w);
    checkBtn.hidden = tapped.length !== q.options.length;
  }

  function reveal(ok: boolean, chosen: string) {
    const q = qs[at]!;
    answered = true;
    results.push({ q, ok, chosen });
    feedback.className = `hz-quiz-feedback ${ok ? "is-right" : "is-wrong"}`;
    feedback.textContent = ok ? (T.quizRight ?? "") : (T.quizWrong ?? "");
    // The whole ayah, to fix the right answer in mind.
    const t = turn;
    void c.wordsOf(q.key).then((ws) => {
      if (t !== turn || qs[at] !== q) return;
      const full = c.el("span", "hz-quiz-full", `${refOf(q.key)}: ${ws.join(" ")}`);
      feedback.append(c.el("br"), full);
    });
    checkBtn.hidden = true;
    nextBtn.textContent = at + 1 < qs.length ? (T.quizNext ?? "") : (T.quizResult ?? "");
    nextBtn.hidden = false;
    showProgress();
    nextBtn.focus({ preventScroll: true });
  }

  function choose(i: number) {
    if (answered) return;
    const q = qs[at]!;
    const btns = optionsEl.querySelectorAll<HTMLButtonElement>("button");
    btns.forEach((b, j) => {
      b.disabled = true;
      if (j === q.answer) b.classList.add("is-right");
      else if (j === i) b.classList.add("is-wrong");
    });
    if (q.kind === "missing-word" && q.blank !== undefined) {
      const blank = promptEl.querySelector(".hz-blank");
      if (blank) {
        blank.textContent = q.options[q.answer]!;
        blank.classList.add(i === q.answer ? "is-right" : "is-wrong");
      }
    }
    reveal(i === q.answer, q.options[i]!);
  }

  checkBtn.onclick = () => {
    const q = qs[at];
    if (!q || answered) return;
    const said = tapped.map((i) => q.options[i]!);
    const ok = sameOrder(said, q.order!);
    builtEl.classList.toggle("is-right", ok);
    builtEl.classList.toggle("is-wrong", !ok);
    if (!ok)
      builtEl.append(
        c.el("span", "hz-quiz-correct", `${ar ? "الصحيح" : tx("Right")}: ${q.order!.join(" ")}`),
      );
    reveal(ok, said.join(" "));
  };
  nextBtn.onclick = () => {
    if (!answered) return;
    at++;
    if (at < qs.length) show();
    else void finish();
  };
  c.$<HTMLButtonElement>("[data-quiz-finish]").onclick = () => void finish();

  function result(): SessionData | null {
    if (!results.length) return null;
    const items: SessionItem[] = results.map((r) => ({
      key: r.q.key,
      ok: r.ok,
      problems: [],
      ...(r.ok ? {} : { note: `${kindName[r.q.kind]} ${ar ? "اخترت" : tx("you chose")} «${r.chosen}»` }),
    }));
    return { mode: "quiz", items, grade: false };
  }
  function close() {
    turn++;
    box.hidden = true;
    keys = [];
    qs = [];
    results.length = 0;
  }
  async function finish() {
    if (!keys.length) return;
    const data = result();
    close();
    if (data) await c.finished(data);
    else c.sync();
  }

  async function open(ks: string[]) {
    const t = ++turn;
    keys = ks;
    qs = [];
    results.length = 0;
    at = 0;
    answered = false;
    nextBtn.hidden = true;
    checkBtn.hidden = true;
    box.hidden = false;
    kindEl.textContent = "";
    optionsEl.replaceChildren();
    promptEl.replaceChildren();
    builtEl.hidden = true;
    feedback.textContent = ar ? "يجهّز التمارين…" : tx("Preparing the exercises…");
    progress.textContent = "";
    c.$("[data-quiz-ref]").textContent = c.label(keys);
    const made = await makeQuiz(
      {
        keys,
        words: (k) => c.wordsOf(k),
        similar: (k) => similarTo(k, ki),
        surahName: c.surahName,
        surahCount: 114,
      },
      Math.min(10, Math.max(5, keys.length * 2)),
    );
    if (t !== turn) return;
    qs = made;
    if (!qs.length) {
      feedback.textContent = ar
        ? "المقطع قصير جدًا للتمارين؛ اختر آيات أكثر."
        : tx("The passage is too short for exercises; choose more ayahs.");
      return;
    }
    show();
  }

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
