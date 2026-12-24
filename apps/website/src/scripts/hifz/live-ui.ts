/**
 * The live recitation panel of «سمّع» (hifz.astro [data-live]): the passage's words hidden (or
 * shown to read along), revealed and coloured as the reader recites; pause, a peek at the next
 * word, finish. The session is then saved (progress, mistakes with clips of the reader's voice,
 * the recording) and its result shown. See session.ts for the listening itself.
 *
 * All the buttons are drawn from the session's state in one place (`render`), so they always agree
 * with each other and with what the microphone is really doing.
 */
import { plainWord } from "./align";
import { hiddenWords } from "./hide";
import { appleTouch, type Engine, type FailCode } from "./listener";
import { liveSupported } from "./live";
import { buildPassage, hiddenClass, hideOptions, type PWord } from "./passage";
import { LiveSession, type LiveSnapshot } from "./session";
import { carryOn, letGo, setCue } from "./phone";
import { speechSupported } from "./recognition";
import { tx } from "./tx";
import type { Ctx, Panel, Problem, SessionData, SessionItem } from "./ui";

/** Back to the page within this time, the recitation goes on by itself. */
const AWAY_MS = 5 * 60_000;
/** A recitation left unfinished waits this long on the device. */
const DRAFT_MS = 12 * 60 * 60_000;
const DRAFT_KEY = "kunuz-hifz-draft-1";
/** A second press on «finish» this long after the first shows the result without the last check. */
const SKIP_MS = 1500;
/** The next surah, begun by itself, stops listening when nothing of it is recited for this long. */
const NEXT_IDLE_MS = 45_000;

interface Draft {
  at: number;
  who: string;
  keys: string[];
  live: LiveSnapshot;
  flagged: [number, string | null][];
}

export function initLive(c: Ctx) {
  const { ar, T } = c;
  const box = c.$("[data-live]");
  const textBox = c.$("[data-live-text]");
  const mic = c.$<HTMLButtonElement>("[data-live-mic]");
  const micLabel = c.$("[data-live-label]");
  const pauseBtn = c.$<HTMLButtonElement>("[data-live-pause]");
  const pauseIcon = c.$("[data-live-pause-icon]");
  const pauseLabel = c.$("[data-live-pause-label]");
  const peekBtn = c.$<HTMLButtonElement>("[data-live-peek]");
  const finishBtn = c.$<HTMLButtonElement>("[data-live-finish]");
  const finishLabel = c.$("[data-live-finish-label]");
  const restartBtn = c.$<HTMLButtonElement>("[data-live-restart]");
  const status = c.$("[data-live-status]");
  const okEl = c.$("[data-live-ok]");
  const badEl = c.$("[data-live-bad]");
  const peekEl = c.$("[data-live-peeks]");
  const timeEl = c.$("[data-live-time]");
  const bar = c.$("[data-live-bar]");
  const strictBox = c.$<HTMLInputElement>("[data-strict]");

  let keys: string[] = [];
  let words: PWord[] = [];
  let session: LiveSession | null = null;
  /** The recitation shown is over: its words can be tapped to see what was heard. */
  let over = false;
  let seed = 1;
  let opts = hideOptions(c, seed);
  /** Strict mode: words found wrong (with the reader already past them), and what was heard. */
  let flagged = new Map<number, string | undefined>();
  let lastNext = -1;
  let openingSince = 0;
  let finishingSince = 0;
  /** A line shown under the buttons for a few seconds. */
  let note = "";
  let noteTimer = 0;
  let nextTimer = 0;
  /** Changes whenever another passage (or the same one afresh) is opened. */
  let turn = 0;

  const strict = () => strictBox.checked;
  const engine = (): Engine => (c.chip("engine") === "ai" ? "ai" : "browser");
  setCue(T.cue ?? "", c.locale);
  // On iPhone the microphone stays ready between recitations (phone.ts): not under other sounds.
  c.turn.onOther = letGo;
  const listening = () => session?.phase === "listening" || session?.phase === "opening";

  const errorText = (code: FailCode): string => {
    // Inside another app's browser (Facebook, Instagram) the question is never asked.
    if (code === "denied" && /FBAN|FBAV|Instagram|Line\//.test(navigator.userAgent)) return T.eInApp ?? "";
    const instant = session?.engine === "browser";
    const m: Record<FailCode, string | undefined> = {
      denied: T.eDenied,
      nomic: T.eNoMic,
      deaf: instant && appleTouch() ? T.eDeafPhone : T.eDeaf,
      unavailable: instant ? T.eNoInstant : T.eUnavailable,
      quota: T.eQuota,
      busy: T.eBusy,
      network: T.eNetwork,
      start: T.eStart,
    };
    return m[code] ?? "";
  };

  function tell(text: string) {
    note = text;
    clearTimeout(noteTimer);
    noteTimer = window.setTimeout(() => {
      note = "";
      render();
    }, 6000);
    render();
  }

  // ---------- drawing ----------

  /** The first mistake not put right yet, in strict mode (-1 when none). */
  const openMistake = () =>
    strict() && session ? session.aligner.states.findIndex((x) => x === "wrong" || x === "missing") : -1;

  /** Every button and label of the panel, from the session's state. */
  function render() {
    const s = session;
    const p = s?.phase ?? "idle";
    const on = listening();
    // Paused before anything was recited is no different from not started.
    const started = on || (p === "paused" && (s!.aligner.begun || s!.seconds >= 1));
    mic.setAttribute("aria-pressed", String(on));
    mic.setAttribute("aria-busy", String(p === "opening" || (!!s?.trouble && s.trouble !== "quiet")));
    mic.disabled = p === "finishing";
    if (!on) mic.style.removeProperty("--lvl");
    micLabel.textContent =
      (over
        ? T.again
        : p === "opening"
          ? T.liveOpening
          : p === "listening"
            ? s!.trouble === "quiet"
              ? T.liveAgain
              : T.liveListening
            : started
              ? T.livePaused
              : p === "finishing"
                ? T.liveFinishing
                : T.micStart) ?? "";
    pauseBtn.hidden = !started;
    pauseIcon.textContent = on ? "⏸" : "▶";
    pauseLabel.textContent = (on ? T.livePause : T.liveResume) ?? "";
    peekBtn.hidden = !started;
    peekBtn.disabled = !s || s.aligner.next() < 0;
    finishBtn.hidden = !started && p !== "finishing";
    finishLabel.textContent = (p === "finishing" ? T.liveSkip : T.liveFinish) ?? "";
    restartBtn.hidden = p !== "paused" || !s?.aligner.begun;

    const stop = openMistake();
    let text = "";
    if (p === "finishing") text = "";
    else if (s?.error) text = errorText(s.error);
    else if (p === "opening") text = Date.now() - openingSince > 2500 ? (T.liveAsk ?? "") : "";
    else if (s?.trouble)
      text =
        { offline: T.tOffline, interrupted: T.tInterrupted, quiet: T.tQuiet, reconnecting: T.tBack }[
          s.trouble
        ] ?? "";
    else if (note) text = note;
    else if (stop >= 0 && started && words[stop])
      text = ar ? `صحّح «${words[stop].text}» ثم تابع.` : tx("Put «{0}» right, then go on.", words[stop].text);
    else if (p === "listening" && s!.waiting > 0) text = T.liveChecking ?? "";
    if (status.textContent !== text) status.textContent = text;
  }

  function paint() {
    const a = session?.aligner;
    const st = a?.states;
    const peeks = session?.peeks;
    const next = st ? st.indexOf("pending") : 0;
    let ok = 0;
    let bad = 0;
    let reached = 0;
    if (st && a) {
      const lastOk = st.lastIndexOf("ok");
      st.forEach((x, i) => {
        if ((x === "wrong" || x === "missing") && i < lastOk && !flagged.has(i) && !a.unsure(i)) {
          const h = a.heardOf[i]!;
          flagged.set(i, x === "wrong" && h >= 0 ? a.heard[h]?.w : undefined);
        }
      });
    }
    // Strict mode: nothing after the first unresolved mistake is shown until it is put right.
    const stop = openMistake();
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
          // Could not be checked (the connection): shown as it is, and not a mistake.
        } else if (!a?.unsure(i)) {
          bad++;
          e.classList.add(s === "wrong" ? "hz-bad" : "hz-miss");
        }
      }
      if (i === next && !over) e.classList.add("is-next");
    });
    okEl.textContent = c.num(ok);
    badEl.textContent = c.num(bad);
    peekEl.textContent = c.num(peeks?.size ?? 0);
    timeEl.textContent = c.clock(session?.seconds ?? 0);
    bar.style.inlineSize = `${words.length ? (reached / words.length) * 100 : 0}%`;
    if (next >= 0 && next !== lastNext && listening()) {
      lastNext = next;
      const e = words[next]!.el;
      const r = e.getBoundingClientRect();
      const b = textBox.getBoundingClientRect();
      if (r.top < b.top + 8 || r.bottom > b.bottom - 8)
        textBox.scrollTo({ top: textBox.scrollTop + (r.top - b.top) - b.height / 3, behavior: "smooth" });
    }
  }

  /** The hiding pattern, ayah by ayah. */
  function mask() {
    opts = hideOptions(c, seed);
    for (let a = 0; a < keys.length; a++) {
      const ws = words.filter((w) => w.a === a);
      const m = hiddenWords(ws.length, opts, a + 1);
      ws.forEach((w, k) => (w.hidden = m[k]! && !(opts.hint && k === 0)));
    }
    textBox.classList.toggle("hz-no-numbers", !opts.numbers);
  }

  /** The words' elements, in the look and hiding chosen; the recitation's state is not touched. */
  async function draw(): Promise<boolean> {
    const t = turn;
    opts = hideOptions(c, seed);
    const built = await buildPassage(c, textBox, keys, opts.pattern === "letter", () => t === turn);
    if (!built || t !== turn) return false;
    words = built.words;
    mask();
    paint();
    return true;
  }

  // ---------- the recitation ----------

  function makeSession() {
    const s: LiveSession = new LiveSession(
      words.map((w) => w.text),
      {
        update: () => {
          if (s !== session) return;
          paint();
          render();
          keepSoon();
        },
        change: () => {
          if (s !== session) return;
          if (s.phase === "opening") openingSince ||= Date.now();
          else openingSince = 0;
          c.awake.set("live", listening());
          if (!listening()) {
            c.turn.free("live");
            if (s.phase === "paused") keep();
          }
          render();
          c.sync();
        },
        level: (v) => {
          if (s === session && listening()) mic.style.setProperty("--lvl", Math.min(1, v * 2.5).toFixed(2));
        },
        complete: (timeUp) => {
          // In strict mode the recitation is not over while a mistake waits to be put right.
          if (s === session && s.phase !== "finishing" && (timeUp || openMistake() < 0)) void finish(!timeUp);
        },
        switched: (to) => {
          if (s !== session) return;
          c.setChip("engine", to);
          tell(T.toBrowser ?? "");
        },
      },
      engine(),
    );
    return s;
  }

  /** Opens the panel on these ayahs, ready to start. */
  async function open(ks: string[], draft?: Draft) {
    cancel();
    // Warms the cache for the microphone's worklet, so listening starts at once.
    void fetch("/hifz-capture.js").catch(() => undefined);
    keys = ks;
    seed = Math.floor(Math.random() * 1e9);
    flagged = new Map();
    over = false;
    lastNext = -1;
    words = [];
    note = "";
    box.hidden = false;
    c.$("[data-live-ref]").textContent = `${c.label(keys)} — ${c.ayahsTxt(keys.length)}`;
    if (!(await draw())) return;
    session = makeSession();
    if (draft && session.restore(draft.live))
      flagged = new Map(draft.flagged.map(([i, w]) => [i, w ?? undefined]));
    paint();
    render();
    c.sync();
  }

  /** The big button: starts, pauses, goes on; after the end, starts over. */
  function press() {
    if (over) {
      void again();
      return;
    }
    if (!session || !words.length) return;
    if (session.phase === "listening" && session.trouble === "quiet") session.renew();
    else if (listening()) session.pause();
    else listen();
  }

  function listen() {
    if (!session || session.phase === "finishing") return;
    note = "";
    c.turn.take("live", () => session?.pause("elsewhere"));
    session.start();
  }

  /**
   * The surah after the one just recited: opened and listened to at once, so the reader goes on
   * without a press. `said`: its first words, when they came before the last surah was over.
   */
  async function next(ks: string[], said: string[]) {
    const t = turn + 1;
    await open(ks);
    if (t !== turn || !session) return;
    const s = session;
    s.begin(said);
    carryOn();
    listen();
    nextTimer = window.setTimeout(() => {
      if (s === session && !s.aligner.begun) s.pause();
    }, NEXT_IDLE_MS);
  }

  /** The same passage from its beginning. */
  async function again() {
    const ks = keys;
    c.sync();
    await open(ks);
    listen();
  }

  function peek() {
    const j = session?.peek() ?? -1;
    if (j < 0) return;
    paint();
    render();
    words[j]?.el.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  /** What was recited, ayah by ayah (one left half way counts only if it already had a mistake). */
  function result(s: LiveSession, audio: Blob | null): SessionData | null {
    const st = s.aligner.states;
    const items: SessionItem[] = [];
    let okWords = 0;
    let reachedWords = 0;
    for (let a = 0; a < keys.length; a++) {
      const idx = words.map((w, i) => (w.a === a ? i : -1)).filter((i) => i >= 0);
      const states = idx.map((i) => st[i]!);
      const reached = states.filter((x) => x !== "pending").length;
      if (!reached) continue;
      const problems: Problem[] = [];
      let unsure = false;
      for (const i of idx) {
        const x = st[i];
        const w = words[i]!;
        if (s.aligner.unsure(i)) unsure = true;
        else if (x === "wrong" || x === "missing") {
          const h = s.aligner.heardOf[i]!;
          problems.push({
            w: w.w,
            t: x,
            h: x === "wrong" && h >= 0 ? s.aligner.heard[h]?.w : undefined,
            word: w.text,
            clip: s.clips.get(i),
          });
        } else if (x === "ok" && strict() && flagged.has(i))
          problems.push({ w: w.w, t: "wrong", h: flagged.get(i), word: w.text, fixed: true });
        else if (x === "ok" && s.peeks.has(i)) problems.push({ w: w.w, t: "peek", word: w.text });
      }
      const complete = reached === states.length;
      // Part of the ayah could not be checked: it is not graded, unless a mistake was heard in it.
      if ((!complete || unsure) && !problems.some((p) => p.t !== "peek")) continue;
      reachedWords += reached;
      okWords += states.filter((x) => x === "ok").length;
      items.push({ key: keys[a]!, ok: complete && !problems.length, problems });
    }
    if (!items.length) return null;
    return {
      mode: "live",
      items,
      secs: Math.round(s.seconds),
      audio,
      peeks: s.peeks.size,
      words: reachedWords,
      okWords,
    };
  }

  /** `through`: every word was recited, and it ended by itself. */
  async function finish(through = false) {
    const s = session;
    if (!s) return;
    if (s.phase === "finishing") {
      if (Date.now() - finishingSince > SKIP_MS) s.skipWait();
      return;
    }
    if (over || s.phase === "idle") return;
    finishingSince = Date.now();
    const t = turn;
    const res = await s.finish();
    if (t !== turn || s !== session) return;
    drop();
    const data = result(s, res.audio);
    if (!data) {
      // Nothing of the passage was heard: ready to start again at once.
      session = makeSession();
      paint();
      tell(T.liveNothing ?? "");
      c.sync();
      return;
    }
    if (through) data.through = { after: s.aligner.beyond() };
    over = true;
    paint();
    render();
    c.sync();
    await c.finished(data);
  }

  /** Stops without saving (`leaving`: the page goes, the recitation waits on the device). */
  function cancel(leaving = false) {
    if (leaving) keep();
    turn++;
    clearTimeout(noteTimer);
    clearTimeout(keepTimer);
    clearTimeout(nextTimer);
    note = "";
    session?.cancel();
    session = null;
    over = false;
    c.turn.free("live");
    c.awake.set("live", false);
    if (!leaving) drop();
  }

  // ---------- an unfinished recitation stays on the device ----------

  let keepTimer = 0;
  function keep() {
    clearTimeout(keepTimer);
    keepTimer = 0;
    if (!session || over || !session.aligner.begun) return;
    const d: Draft = {
      at: Date.now(),
      who: c.P.name,
      keys,
      live: session.snapshot(),
      flagged: [...flagged].map(([i, w]) => [i, w ?? null]),
    };
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    } catch {
      // Not kept; the recitation itself is not affected.
    }
  }
  const keepSoon = () => {
    keepTimer ||= window.setTimeout(keep, 1500);
  };
  const drop = () => {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // Storage unavailable: nothing was kept either.
    }
  };
  const readDraft = (): Draft | null => {
    try {
      return JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null") as Draft | null;
    } catch {
      return null;
    }
  };
  /** The recitation left unfinished last time, opened paused where it stopped: its ayahs, or null. */
  async function resumeKept(): Promise<string[] | null> {
    const d = readDraft();
    const fits =
      d &&
      Date.now() - d.at < DRAFT_MS &&
      d.who === c.P.name &&
      Array.isArray(d.keys) &&
      d.keys.length > 0 &&
      d.keys.every((k) => /^\d{1,3}:\d{1,3}$/.test(k)) &&
      typeof d.live?.follow?.s === "string" &&
      Array.isArray(d.flagged);
    if (!d || !fits) {
      drop();
      return null;
    }
    await open(d.keys, d);
    if (!session?.aligner.begun) {
      cancel();
      box.hidden = true;
      // Without a connection the text did not come: it waits for another time.
      if (words.length < d.live.follow.s.length)
        try {
          localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
        } catch {
          // Not kept.
        }
      return null;
    }
    keep();
    tell(T.liveKept ?? "");
    return keys;
  }

  // ---------- the page around it ----------

  mic.onclick = press;
  pauseBtn.onclick = () => (listening() ? session!.pause() : press());
  peekBtn.onclick = peek;
  finishBtn.onclick = () => void finish();
  restartBtn.onclick = () => void open(keys);
  // Words already said (or peeked) can be tapped to hear the reciter say them, but not while the
  // microphone is listening.
  textBox.addEventListener("click", (e) => {
    const t = (e.target as Element).closest<HTMLElement>(".hz-w");
    if (!t || listening() || session?.phase === "finishing") return;
    const i = words.findIndex((w) => w.el === t);
    if (i < 0 || t.classList.contains("is-masked") || t.classList.contains("is-shadow")) return;
    if (t.classList.contains("hz-bad") && session) {
      const h = session.aligner.heardOf[i]!;
      const said = h >= 0 ? session.aligner.heard[h]?.w : undefined;
      if (said)
        c.say(
          ar
            ? `سمعنا «${said}» بدل «${words[i]!.text}»`
            : tx("We heard «{0}» instead of «{1}»", said, words[i]!.text),
        );
    }
    void c.playWord(keys[words[i]!.a]!, words[i]!.w);
  });
  // The options change what is on the page at once, without touching the recitation.
  for (const g of ["hpat", "hpct", "hstyle", "look"])
    c.onChip(g, () => {
      if (!words.length) return;
      const letters = c.chip("hpat") === "letter";
      if (g === "look" || letters !== (opts.pattern === "letter")) void draw();
      else {
        mask();
        paint();
      }
    });
  for (const k of ["hide-numbers", "hint-first"])
    c.$(`[data-${k}]`).addEventListener("change", () => {
      if (!words.length) return;
      mask();
      paint();
    });
  strictBox.addEventListener("change", () => {
    paint();
    render();
  });
  c.onChip("engine", () => session?.use(engine()));

  // The page hidden (another app, the screen off, a call): it pauses, and goes on when it is back.
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.visibilityState === "hidden") {
        if (listening()) session!.pause("away");
        letGo();
        keep();
      } else {
        void c.awake.apply();
        if (session?.phase === "paused" && session.reason === "away" && !box.hidden) {
          c.turn.take("live", () => session?.pause("elsewhere"));
          session.comeBack(AWAY_MS);
        }
      }
    },
    { signal: c.bye },
  );
  window.addEventListener(
    "pagehide",
    () => {
      keep();
      if (!listening()) letGo();
    },
    { signal: c.bye },
  );
  const clockTimer = window.setInterval(() => {
    if (!session || !listening()) return;
    timeEl.textContent = c.clock(session.seconds);
    if (session.phase === "opening") render();
  }, 500);
  c.bye.addEventListener("abort", () => {
    clearInterval(clockTimer);
    cancel(true);
    letGo();
  });

  const panel: Panel = {
    open: (ks) => open(ks),
    get holds() {
      return !!session && !over;
    },
    show() {
      box.hidden = false;
      render();
    },
    leave() {
      if (listening()) session!.pause("elsewhere");
      box.hidden = true;
    },
    go() {
      if (session && !over && !listening()) listen();
    },
    take() {
      const s = session;
      if (!s || over || !s.aligner.begun) {
        cancel();
        box.hidden = true;
        return null;
      }
      s.pause("elsewhere");
      s.aligner.settleAll();
      const data = result(s, s.tape.all());
      cancel();
      box.hidden = true;
      return data;
    },
  };
  return Object.assign(panel, {
    resumeKept,
    next,
    supported: liveSupported() || speechSupported(),
    /** For tests and the result: the plain words of the passage. */
    plain: () => words.map((w) => plainWord(w.text)),
  });
}

export type LiveUI = ReturnType<typeof initLive>;
