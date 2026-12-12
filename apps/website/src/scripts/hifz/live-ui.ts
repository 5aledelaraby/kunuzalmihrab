/**
 * The live recitation panel of «سمّع» (hifz.astro [data-live]): the passage's words hidden (or
 * shown to read along), revealed and coloured as the reader recites; pause, a peek at the next
 * word, finish. The session is then saved (progress, mistakes with clips of the reader's voice,
 * the recording) and its result shown. See live.ts for the listening itself.
 */
import { plainWord } from "./align";
import { hiddenWords } from "./hide";
import { LiveSession, liveSupported } from "./live";
import { buildPassage, hiddenClass, hideOptions } from "./passage";
import { BrowserSession, speechSupported } from "./speech";
import { quietSite, type Ctx, type Problem, type SessionItem } from "./ui";
import type { ReciteError } from "./voice";
import { tx } from "./tx";

interface Word {
  /** Hidden by the chosen pattern until recited. */
  hidden: boolean;
  /** Index of its ayah in the passage. */
  a: number;
  /** Position in the ayah (from 1). */
  w: number;
  text: string;
  el: HTMLElement;
}

export function initLive(c: Ctx) {
  const { ar, T } = c;
  const box = c.$("[data-live]");
  const textBox = c.$("[data-live-text]");
  const mic = c.$<HTMLButtonElement>("[data-live-mic]");
  const micLabel = c.$("[data-live-label]");
  const pauseBtn = c.$<HTMLButtonElement>("[data-live-pause]");
  const pauseLabel = c.$("[data-live-pause-label]");
  const peekBtn = c.$<HTMLButtonElement>("[data-live-peek]");
  const finishBtn = c.$<HTMLButtonElement>("[data-live-finish]");
  const status = c.$("[data-live-status]");
  const okEl = c.$("[data-live-ok]");
  const badEl = c.$("[data-live-bad]");
  const peekEl = c.$("[data-live-peeks]");
  const timeEl = c.$("[data-live-time]");
  const bar = c.$("[data-live-bar]");
  let keys: string[] = [];
  let words: Word[] = [];
  let session: LiveSession | BrowserSession | null = null;
  /** The session just finished (its words can be tapped to see what was heard). */
  let lastSession: LiveSession | BrowserSession | null = null;
  let opts = hideOptions(c, 1);
  let strict = false;
  /** Strict mode: words found wrong (with the reader already past them), and what was heard. */
  let flagged = new Map<number, string | undefined>();
  let clockTimer = 0;
  let waiting = 0;
  let finishing = false;
  let lastNext = -1;
  type Lock = { release(): Promise<void> };
  let wake: Lock | null = null;
  const awake = async (on: boolean) => {
    try {
      const wl = (navigator as Navigator & { wakeLock?: { request(t: "screen"): Promise<Lock> } }).wakeLock;
      if (on && !wake && wl) wake = await wl.request("screen");
      if (!on && wake) {
        await wake.release();
        wake = null;
      }
    } catch {
      wake = null;
    }
  };

  const errorText = (code: ReciteError["code"] | "mic" | string) => {
    const m: Record<string, [string, string]> = {
      NotAllowedError: [
        "اسمح للموقع باستخدام الميكروفون من إعدادات المتصفح ثم أعد المحاولة.",
        "Allow this site to use the microphone in your browser settings, then try again.",
      ],
      NotFoundError: ["لم نجد ميكروفونًا في هذا الجهاز.", "No microphone was found on this device."],
      slow: [
        "ضغط كبير الآن؛ تابع وسيُستكمل التحقق.",
        "Busy right now; keep going and checking will catch up.",
      ],
      busy: [
        "تعذّر التحقق من جزء من تلاوتك؛ تابع القراءة.",
        "Part of your recitation could not be checked; keep going.",
      ],
      network: ["تحقّق من اتصال الإنترنت.", "Check your internet connection."],
      unavailable: [
        "التسميع بالصوت غير متاح الآن؛ اختر «أكشف بنفسي».",
        "Reciting aloud is unavailable now; choose «I reveal it myself».",
      ],
    };
    const t = m[code === "SecurityError" ? "NotAllowedError" : code] ?? [
      "تعذّر بدء التسجيل.",
      "Recording could not start.",
    ];
    return ar ? t[0] : tx(t[1]);
  };

  /** Opens the panel on these ayahs, ready to start. */
  async function open(ks: string[]) {
    cancel();
    // Warms the cache for the microphone's worklet, so listening starts at once.
    void fetch("/hifz-capture.js").catch(() => undefined);
    keys = ks;
    opts = hideOptions(c, Math.floor(Math.random() * 1e9));
    strict = c.$<HTMLInputElement>("[data-strict]").checked;
    flagged = new Map();
    words = (await buildPassage(c, textBox, keys, opts.pattern === "letter")).words;
    // The hiding pattern, ayah by ayah.
    for (let a = 0; a < keys.length; a++) {
      const ws = words.filter((w) => w.a === a);
      const mask = hiddenWords(ws.length, opts, a + 1);
      ws.forEach((w, k) => (w.hidden = mask[k]! && !(opts.hint && k === 0)));
    }
    textBox.classList.toggle("hz-no-numbers", !opts.numbers);
    c.$("[data-live-ref]").textContent = `${c.label(keys)} — ${c.ayahsTxt(keys.length)}`;
    okEl.textContent = c.num(0);
    badEl.textContent = c.num(0);
    peekEl.textContent = c.num(0);
    timeEl.textContent = c.clock(0);
    bar.style.inlineSize = "0%";
    status.textContent = "";
    mic.hidden = false;
    mic.disabled = false;
    mic.setAttribute("aria-pressed", "false");
    micLabel.textContent = T.liveStart ?? "";
    pauseBtn.hidden = true;
    peekBtn.hidden = true;
    finishBtn.hidden = true;
    lastNext = -1;
    paint();
    box.hidden = false;
    box.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  function paint() {
    const st = session?.aligner.states;
    const peeks = session?.peeks;
    const next = st ? st.indexOf("pending") : 0;
    let ok = 0;
    let bad = 0;
    let reached = 0;
    // Strict mode: nothing after the first unresolved mistake is shown until it is put right.
    let lastOk = -1;
    if (st)
      for (let i = st.length - 1; i >= 0; i--)
        if (st[i] === "ok") {
          lastOk = i;
          break;
        }
    if (st && session)
      st.forEach((x, i) => {
        if ((x === "wrong" || x === "missing") && i < lastOk && !flagged.has(i)) {
          const h = session!.aligner.heardOf[i]!;
          flagged.set(i, x === "wrong" && h >= 0 ? session!.aligner.heard[h]?.w : undefined);
        }
      });
    const stop = strict && st ? st.findIndex((x) => x === "wrong" || x === "missing") : -1;
    const hide = hiddenClass(opts.pattern, opts.style);
    words.forEach((w, i) => {
      const s = st?.[i] ?? "pending";
      const e = w.el;
      e.classList.remove(
        "hz-ok",
        "hz-bad",
        "hz-miss",
        "hz-pend",
        "is-masked",
        "is-shadow",
        "is-letter",
        "is-next",
        "is-peek",
        "was-peek",
      );
      if (s === "pending" || (stop >= 0 && i > stop)) {
        if (peeks?.has(i)) e.classList.add("is-peek");
        else e.classList.add(w.hidden ? hide : "hz-pend");
      } else {
        reached++;
        if (s === "ok") {
          ok++;
          e.classList.add("hz-ok");
          if (peeks?.has(i)) e.classList.add("was-peek");
        } else {
          bad++;
          e.classList.add(s === "wrong" ? "hz-bad" : "hz-miss");
        }
      }
      if (i === next) e.classList.add("is-next");
    });
    if (stop >= 0 && session && !finishing)
      status.textContent = ar
        ? `صحّح «${words[stop]!.text}» ثم تابع.`
        : tx("Put «{0}» right, then go on.", words[stop]!.text);
    okEl.textContent = c.num(ok);
    badEl.textContent = c.num(bad);
    peekEl.textContent = c.num(peeks?.size ?? 0);
    bar.style.inlineSize = `${words.length ? (reached / words.length) * 100 : 0}%`;
    if (next >= 0 && next !== lastNext && session) {
      lastNext = next;
      const e = words[next]!.el;
      const r = e.getBoundingClientRect();
      const b = textBox.getBoundingClientRect();
      if (r.top < b.top + 8 || r.bottom > b.bottom - 8)
        textBox.scrollTo({ top: textBox.scrollTop + (r.top - b.top) - b.height / 3, behavior: "smooth" });
    }
  }

  const setStatus = () => {
    if (!session) return;
    status.textContent = finishing
      ? (T.liveFinishing ?? "")
      : waiting > 0 && !session.paused
        ? (T.liveChecking ?? "")
        : "";
  };

  async function begin() {
    if (session || !words.length) return;
    c.stopAudio();
    quietSite();
    finishing = false;
    waiting = 0;
    const instant = c.chip("engine") === "browser" && speechSupported();
    const Engine = instant ? BrowserSession : LiveSession;
    const s = new Engine(
      words.map((w) => w.text),
      {
        update: paint,
        level: (v) => mic.style.setProperty("--lvl", Math.min(1, v * 2.5).toFixed(2)),
        waiting: (n) => {
          waiting = n;
          setStatus();
        },
        error: (code) => {
          if (code === "unavailable") {
            status.textContent = errorText(code);
            cancel();
            return;
          }
          status.textContent = errorText(code);
          setTimeout(setStatus, 4000);
        },
        complete: () => void finish(),
      },
    );
    session = s;
    try {
      await s.start();
    } catch (e) {
      session = null;
      status.textContent = errorText(
        (e as { name?: string; code?: string })?.code ?? (e as { name?: string })?.name ?? "mic",
      );
      return;
    }
    void awake(true);
    mic.setAttribute("aria-pressed", "true");
    mic.disabled = true;
    micLabel.textContent = T.liveListening ?? "";
    pauseBtn.hidden = false;
    peekBtn.hidden = false;
    finishBtn.hidden = false;
    pauseLabel.textContent = T.livePause ?? "";
    setStatus();
    paint();
    clockTimer = window.setInterval(() => {
      if (!session) return;
      timeEl.textContent = c.clock(session.seconds);
    }, 500);
  }

  function togglePause() {
    if (!session) return;
    if (session.paused) {
      session.resume();
      pauseLabel.textContent = T.livePause ?? "";
      mic.setAttribute("aria-pressed", "true");
      micLabel.textContent = T.liveListening ?? "";
      peekBtn.hidden = false;
    } else {
      session.pause();
      pauseLabel.textContent = T.liveResume ?? "";
      mic.setAttribute("aria-pressed", "false");
      mic.style.removeProperty("--lvl");
      micLabel.textContent = T.livePaused ?? "";
      peekBtn.hidden = true;
    }
    setStatus();
  }

  function peek() {
    if (!session) return;
    const j = session.peek();
    if (j < 0) return;
    paint();
    words[j]!.el.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  async function finish() {
    const s = session;
    if (!s || finishing) return;
    finishing = true;
    setStatus();
    pauseBtn.hidden = true;
    peekBtn.hidden = true;
    finishBtn.hidden = true;
    mic.setAttribute("aria-pressed", "false");
    mic.style.removeProperty("--lvl");
    clearInterval(clockTimer);
    const res = await s.finish();
    void awake(false);
    timeEl.textContent = c.clock(res.seconds);
    session = s;
    paint();
    session = null;
    lastSession = s;
    finishing = false;
    const st = s.aligner.states;
    // One item per ayah recited (an ayah left half way counts only if it already had a mistake).
    const items: SessionItem[] = [];
    let okWords = 0;
    let reachedWords = 0;
    for (let a = 0; a < keys.length; a++) {
      const idx = words.map((w, i) => (w.a === a ? i : -1)).filter((i) => i >= 0);
      const states = idx.map((i) => st[i]!);
      const reached = states.filter((x) => x !== "pending").length;
      if (!reached) continue;
      const problems: Problem[] = [];
      for (const i of idx) {
        const x = st[i];
        const w = words[i]!;
        if (x === "wrong" || x === "missing") {
          const h = s.aligner.heardOf[i]!;
          problems.push({
            w: w.w,
            t: x,
            h: x === "wrong" && h >= 0 ? s.aligner.heard[h]?.w : undefined,
            word: w.text,
            clip: s.clips.get(i),
          });
        } else if (x === "ok" && strict && flagged.has(i))
          problems.push({ w: w.w, t: "wrong", h: flagged.get(i), word: w.text, fixed: true });
        else if (x === "ok" && s.peeks.has(i)) problems.push({ w: w.w, t: "peek", word: w.text });
      }
      const complete = reached === states.length;
      if (!complete && !problems.some((p) => p.t !== "peek")) continue;
      reachedWords += reached;
      okWords += states.filter((x) => x === "ok").length;
      items.push({ key: keys[a]!, ok: complete && !problems.length, problems });
    }
    mic.disabled = false;
    micLabel.textContent = T.liveStart ?? "";
    status.textContent = "";
    if (!items.length) {
      status.textContent = ar
        ? "لم نسمع تلاوة من هذا المقطع. اضغط «ابدأ التسميع» واقرأ بصوت واضح."
        : tx("No recitation of this passage was heard. Press «Start reciting» and recite clearly.");
      paint();
      return;
    }
    const data = {
      mode: "live",
      items,
      secs: Math.round(res.seconds),
      audio: res.audio,
      peeks: s.peeks.size,
      words: reachedWords,
      okWords,
    };
    const saved = await c.saveSession(data);
    c.showResult(data, saved);
  }

  /** Stops without saving (another passage, another tab, leaving the page). */
  function cancel() {
    clearInterval(clockTimer);
    session?.cancel();
    session = null;
    finishing = false;
    void awake(false);
    mic.style.removeProperty("--lvl");
    mic.setAttribute("aria-pressed", "false");
  }

  mic.onclick = () => void begin();
  pauseBtn.onclick = togglePause;
  peekBtn.onclick = peek;
  finishBtn.onclick = () => void finish();
  // Words already said (or peeked) can be tapped to hear the reciter say them.
  textBox.addEventListener("click", (e) => {
    const t = (e.target as Element).closest<HTMLElement>(".hz-w");
    if (!t || session) return;
    const i = words.findIndex((w) => w.el === t);
    if (i < 0 || t.classList.contains("is-masked") || t.classList.contains("is-shadow")) return;
    if (t.classList.contains("hz-bad") && lastSession) {
      const h = lastSession.aligner.heardOf[i]!;
      const said = h >= 0 ? lastSession.aligner.heard[h]?.w : undefined;
      if (said)
        c.say(
          ar
            ? `سمعنا «${said}» بدل «${words[i]!.text}»`
            : tx("We heard «{0}» instead of «{1}»", said, words[i]!.text),
        );
    }
    void c.playWord(keys[words[i]!.a]!, words[i]!.w);
  });
  document.addEventListener("astro:before-swap", cancel, { once: true });

  return {
    open,
    cancel,
    get active() {
      return !!session;
    },
    supported: liveSupported(),
    /** For tests and the result: the plain words of the passage. */
    plain: () => words.map((w) => plainWord(w.text)),
  };
}

export type LiveUI = ReturnType<typeof initLive>;
