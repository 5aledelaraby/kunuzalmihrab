/**
 * One ayah at a time (hifz.astro [data-test]): «بصوتي» (record the ayah, see each word right, wrong or
 * missing, compare with the reciter, the ayah's tajweed rules) and «أكتب الآية». Two panels that share
 * one card, each with its own place in the passage.
 */
import { tajweedNodes } from "../../lib/qcom";
import { align, toWords, type WordState } from "./align";
import { RULES, rulesOf, tajweedHtml, tajweedWords } from "./tajweed";
import { tx } from "./tx";
import { button, el, type Ctx, type Panel, type Problem, type SessionItem } from "./ui";
import { Recorder, ReciteError, prepare, transcribe } from "./voice";

/** The longest recording of one ayah. */
const MAX_SECONDS = 180;

interface Place {
  keys: string[];
  /** The ayah shown. */
  at: number;
  results: SessionItem[];
}

/** idle → opening → recording → checking → checked; the microphone's button follows it. */
type State = "idle" | "opening" | "recording" | "checking" | "checked";

export function initCard(c: Ctx) {
  const { ar, T } = c;
  const box = c.$("[data-test]");
  const wordsBox = c.$("[data-test-words]");
  const voiceBox = c.$("[data-voice-box]");
  const typeBox = c.$("[data-type-box]");
  const typeArea = c.$<HTMLTextAreaElement>("[data-type]");
  const scoreEl = c.$("[data-score]");
  const mic = c.$<HTMLButtonElement>("[data-mic]");
  const micLabel = c.$("[data-mic-label]");
  const status = c.$("[data-voice-status]");
  const heardEl = c.$("[data-heard]");
  const compareBox = c.$("[data-compare]");
  const tjBox = c.$<HTMLDetailsElement>("[data-tajweed]");
  const gradeBtns = [...document.querySelectorAll<HTMLButtonElement>("[data-grade]")];
  const recorder = new Recorder();
  /** The recordings of the ayahs of the session shown last, for its result. */
  const recordings = new Map<string, Blob>();

  type Which = "voice" | "type";
  const places: Record<Which, Place | null> = { voice: null, type: null };
  let mode: Which = "voice";
  let card: { key: string; words: string[] } | null = null;
  let lastStates: WordState[] | null = null;
  let lastHeard: string[] = [];
  let state: State = "idle";
  /** Changes with every card, recording and press that calls one off: late answers are dropped. */
  let turn = 0;
  let timer = 0;

  // ---------- drawing ----------

  const setGradeSuggestion = (ok: boolean | null) =>
    gradeBtns.forEach((b) =>
      b.classList.toggle("is-suggested", ok !== null && (b.dataset.grade === "1") === ok),
    );

  function show(s: State) {
    state = s;
    clearInterval(timer);
    const on = s === "recording" || s === "opening";
    mic.setAttribute("aria-pressed", String(on));
    mic.setAttribute("aria-busy", String(s === "opening" || s === "checking"));
    mic.disabled = s === "checking";
    if (!on) mic.style.removeProperty("--lvl");
    micLabel.textContent =
      (s === "recording"
        ? T.micStop
        : s === "opening"
          ? T.liveOpening
          : s === "checked"
            ? T.retry
            : T.micStart) ?? "";
    compareBox.hidden = s !== "checked";
    if (!on) c.turn.free("voice");
    c.awake.set("voice", on);
  }

  /** The words of the card, hidden but for what `masked` lets through. */
  function renderWords(words: string[], ayah: number, masked: (i: number) => boolean) {
    const end = el("span", "hz-end", `﴿${ayah.toLocaleString("ar-EG")}﴾`);
    wordsBox.replaceChildren(
      ...words.flatMap((w, i) => {
        const s = el("span", masked(i) ? "hz-w is-masked" : "hz-w", w);
        s.dataset.i = String(i + 1);
        return [s, " "];
      }),
      end,
    );
  }

  const paint = (states: WordState[]) =>
    wordsBox.querySelectorAll<HTMLElement>(".hz-w").forEach((x, i) => {
      x.classList.remove("is-masked", "hz-ok", "hz-bad", "hz-miss");
      const st = states[i];
      x.classList.add(st === "ok" ? "hz-ok" : st === "wrong" ? "hz-bad" : "hz-miss");
    });

  const describe = (states: WordState[]) => {
    const ok = states.filter((s) => s === "ok").length;
    const pct = Math.round((ok / Math.max(1, states.length)) * 100);
    const bad = states.filter((s) => s === "wrong").length;
    const miss = states.filter((s) => s === "missing").length;
    const verdict =
      pct === 100
        ? ar
          ? "ممتاز، تلاوة صحيحة"
          : tx("Excellent, all correct")
        : pct >= 85
          ? ar
            ? "جيد جدًا"
            : tx("Very good")
          : ar
            ? "تحتاج مراجعة"
            : tx("Needs more practice");
    const details = [
      bad ? (ar ? `${c.num(bad)} خطأ` : tx("{0} wrong", bad)) : "",
      miss ? (ar ? `${c.num(miss)} ناقصة` : tx("{0} missing", miss)) : "",
    ].filter(Boolean);
    return `${ar ? `${c.num(pct)}٪` : `${pct}%`} — ${verdict}${details.length ? ` (${details.join(ar ? "، " : ", ")})` : ""}`;
  };

  /** Shows the ayah where this way of reciting is, ready to recite; the end of the passage when none is left. */
  async function showCard() {
    const p = places[mode];
    if (!p) return;
    callOff();
    const t = ++turn;
    const key = p.keys[p.at];
    if (!key) {
      const items = p.results;
      const data = { mode, items };
      places[mode] = null;
      card = null;
      box.hidden = true;
      if (items.length) await c.finished(data);
      else c.sync();
      return;
    }
    card = null;
    const words = await c.wordsOf(key);
    if (t !== turn) return;
    card = { key, words };
    lastStates = null;
    lastHeard = [];
    const hint = c.$<HTMLInputElement>("[data-hint-first]").checked;
    renderWords(words, c.split(key)[1], (w) => !(hint && w === 0));
    c.$("[data-test-ref]").textContent = c.label([key]);
    c.$("[data-test-count]").textContent = ar
      ? `${c.num(p.at + 1)} من ${c.num(p.keys.length)}`
      : tx("{0} of {1}", p.at + 1, p.keys.length);
    c.$("[data-test-bar]").style.inlineSize = `${(p.at / Math.max(1, p.keys.length)) * 100}%`;
    voiceBox.hidden = mode !== "voice";
    typeBox.hidden = mode !== "type";
    show("idle");
    status.textContent = "";
    heardEl.hidden = true;
    typeArea.value = "";
    scoreEl.textContent = "";
    setGradeSuggestion(null);
    // The tajweed panel shows the whole ayah, so it opens only once the ayah has been recited.
    tjBox.hidden = true;
    tjBox.open = false;
    void renderTajweed(key, words.length);
  }

  async function renderTajweed(key: string, wordCount: number) {
    const textBox = c.$("[data-tj-text]");
    const rulesBox = c.$("[data-tj-rules]");
    textBox.replaceChildren();
    rulesBox.replaceChildren();
    const html = await tajweedHtml(key);
    if (!html || card?.key !== key) return;
    const tw = tajweedWords(html, wordCount);
    if (!tw) {
      textBox.replaceChildren(...tajweedNodes(html));
      return;
    }
    textBox.replaceChildren(
      ...tw.flatMap((w, i) => {
        const span = el("span", "hz-tw");
        span.append(...w.nodes);
        span.onclick = () => void c.playWord(key, i + 1);
        return [span, " "];
      }),
    );
    rulesBox.replaceChildren(
      ...rulesOf(tw).map((r) => {
        const info = RULES[r.rule]!;
        const li = el("li");
        const head = el("strong");
        head.append(el("span", `hz-tj-dot tj-${r.rule}`), ar ? info.ar : tx(info.en));
        const ws = el("span", "hz-tj-words");
        for (const i of r.words) {
          const b = button(tw[i]!.text, "", () => void c.playWord(key, i + 1));
          b.lang = "ar";
          ws.append(b);
        }
        li.append(head, el("span", "muted small", ar ? info.dAr : tx(info.dEn)), ws);
        return li;
      }),
    );
  }

  const showTajweed = () => {
    if (!card || !tjBox.hidden) return;
    tjBox.hidden = false;
    tjBox.open = c.$<HTMLInputElement>("[data-show-tajweed]").checked;
  };

  /** Marks the card with what was heard or typed. */
  function mark(heard: string[]) {
    if (!card) return;
    const r = align(heard, card.words);
    lastStates = r.states;
    lastHeard = r.heardOf.map((h) => (h >= 0 ? (heard[h] ?? "") : ""));
    paint(r.states);
    scoreEl.textContent = describe(r.states);
    setGradeSuggestion(r.states.every((s) => s === "ok"));
    showTajweed();
  }

  // ---------- by voice ----------

  const errorText = (e: unknown): string => {
    const code = e instanceof ReciteError ? e.code : (e as { name?: string })?.name;
    const msg: Record<string, [string, string]> = {
      silent: [
        "لم نسمع صوتًا واضحًا. اقترب من الميكروفون وأعد المحاولة.",
        "We could not hear you clearly. Move closer to the microphone and try again.",
      ],
      slow: ["انتظر دقيقة ثم أعد المحاولة.", "Please wait a minute and try again."],
      network: ["تحقّق من اتصال الإنترنت ثم أعد المحاولة.", "Check your connection and try again."],
      unavailable: [
        "التسميع بالصوت غير متاح الآن؛ اختر «اكشف بالضغط».",
        "Reciting aloud is unavailable now; choose «Tap to reveal».",
      ],
      long: [
        "التسجيل أطول من ربع ساعة؛ قسّمه إلى مقاطع أقصر.",
        "The recording is longer than 15 minutes; split it into shorter parts.",
      ],
    };
    if (code === "NotAllowedError" || code === "SecurityError") return T.eDenied ?? "";
    if (code === "NotFoundError") return T.eNoMic ?? "";
    if (code === "quota") return T.eQuota ?? "";
    const m = msg[code ?? ""] ?? [
      "تعذّر التصحيح الآن، جرّب بعد قليل أو اختر «اكشف بالضغط».",
      "Could not check it now; try again shortly or choose «Tap to reveal».",
    ];
    return ar ? m[0] : tx(m[1]);
  };

  /** Stops a recording (or one being opened) without checking it. */
  function callOff() {
    if (state !== "opening" && state !== "recording") return;
    turn++;
    recorder.cancel();
    show("idle");
    status.textContent = "";
  }

  async function record() {
    if (!card) return;
    const t = ++turn;
    c.turn.take("voice", callOff);
    show("opening");
    status.textContent = "";
    try {
      if (!(await recorder.start()) || t !== turn) return;
    } catch (e) {
      if (t !== turn) return;
      show("idle");
      status.textContent = errorText(e);
      return;
    }
    show("recording");
    heardEl.hidden = true;
    scoreEl.textContent = "";
    const meter = () => {
      if (t !== turn || state !== "recording") return;
      mic.style.setProperty("--lvl", Math.min(1, recorder.level() * 2.5).toFixed(2));
      requestAnimationFrame(meter);
    };
    requestAnimationFrame(meter);
    timer = window.setInterval(() => {
      const s = Math.floor((Date.now() - recorder.started) / 1000);
      status.textContent = `⏺ \u2066${c.clock(s)}\u2069`;
      if (s >= MAX_SECONDS) void check();
    }, 500);
  }

  async function check() {
    const now = card;
    if (!now || state !== "recording") return;
    const t = ++turn;
    show("checking");
    status.textContent = T.listening ?? "";
    try {
      const blob = await recorder.stop();
      recordings.set(now.key, blob);
      const { text, speech } = await transcribe(await prepare(blob));
      if (t !== turn) return;
      if (!text) throw new ReciteError("silent");
      mark(toWords(text));
      heardEl.hidden = false;
      heardEl.textContent = `${T.heard}: «${text}»`;
      status.textContent = "";
      show("checked");
      // How long the recitation took beside the reciter's: a hint for the prolongations, not a verdict.
      const sheikh = await c.ayahSeconds(now.key);
      if (t !== turn || !sheikh || speech <= 0) return;
      const fast = speech < sheikh * 0.5;
      scoreEl.append(
        el(
          "span",
          "hz-tempo",
          ar
            ? `مدة تلاوتك ${c.secs(speech)}، ومدة تلاوة الشيخ ${c.secs(sheikh)}.${fast ? " تلاوتك أسرع بكثير؛ تأكّد من إعطاء المدود والغنن حقّها." : ""}`
            : tx(
                "You took {0}; the reciter took {1}.{2}",
                c.secs(speech),
                c.secs(sheikh),
                fast
                  ? tx(
                      " You were much faster; make sure the prolongations and ghunnah get their full length.",
                    )
                  : "",
              ),
        ),
      );
    } catch (e) {
      if (t !== turn) return;
      show("idle");
      status.textContent = errorText(e);
    }
  }

  recorder.onLost = () => void check();
  mic.onclick = () => {
    if (state === "recording") void check();
    else if (state === "opening") callOff();
    else if (state !== "checking") void record();
  };
  c.$<HTMLButtonElement>("[data-voice-retry]").onclick = () => void showCard();
  c.player(c.$("[data-play-mine]"), async () => {
    const blob = recordings.get(card?.key ?? "");
    return !!blob && c.playBlob(blob);
  });
  for (const s of ["[data-play-sheikh]", "[data-listen]"])
    c.player(c.$(s), async () => !!card && c.playAyah(card.key));

  // ---------- by typing, and going on ----------

  c.$<HTMLButtonElement>("[data-type-check]").onclick = () => mark(toWords(typeArea.value));

  gradeBtns.forEach(
    (b) =>
      (b.onclick = () => {
        const p = places[mode];
        const now = card;
        // A second fast press comes before the next ayah is shown: it is not for it.
        if (!p || !now) return;
        const problems: Problem[] = [];
        lastStates?.forEach((s, i) => {
          if (s === "wrong" || s === "missing")
            problems.push({
              w: i + 1,
              t: s,
              h: s === "wrong" ? lastHeard[i] || undefined : undefined,
              word: now.words[i] ?? "",
              clip: recordings.get(now.key),
            });
        });
        p.results.push({ key: now.key, ok: b.dataset.grade === "1", problems });
        p.at++;
        card = null;
        c.turn.take("card", () => undefined);
        c.turn.free("card");
        void showCard();
      }),
  );

  const panel = (which: Which): Panel => ({
    async open(keys) {
      callOff();
      if (which === "voice") recordings.clear();
      mode = which;
      places[which] = { keys, at: 0, results: [] };
      box.hidden = false;
      await showCard();
    },
    get holds() {
      return !!places[which];
    },
    show() {
      box.hidden = false;
      // Back to the same card as it was; the other way of reciting may have used it meanwhile.
      const p = places[which];
      if (mode === which && card && card.key === p?.keys[p.at]) return;
      mode = which;
      void showCard();
    },
    leave() {
      callOff();
      box.hidden = true;
    },
    go: () => undefined,
    take() {
      const p = places[which];
      if (mode === which) {
        callOff();
        turn++;
        card = null;
        box.hidden = true;
      }
      places[which] = null;
      return p?.results.length ? { mode: which, items: p.results } : null;
    },
  });
  c.bye.addEventListener("abort", () => {
    turn++;
    clearInterval(timer);
    recorder.cancel();
  });

  return { voice: panel("voice"), type: panel("type"), recordings };
}
