/**
 * «فوري» on iPhone and iPad: Safari's own speech recognition.
 *
 * From iOS 27.0 (still in 27.3) only the first round of recognition in a tab hears. When it is
 * closed iOS stops the microphone's unit, WebKit believes it is still running, and every later round
 * gets silence, also after a reload (WebKit bugs 326069 and 321436; fixed in WebKit on 14 December
 * 2026, 330147@main, in no iOS release yet). A round may last an hour, and silence does not end it.
 *
 * So the page keeps one round, and the recitations take turns with it: a pause, the end of a surah,
 * another passage or tab only stop reading its words, and the next recitation goes on with the same
 * round. The microphone is let go of when nobody has used it for a while, when the page is hidden or
 * left, and when another sound or recording needs it.
 *
 * When a new round is needed all the same, a short spoken cue comes first, and the round is not
 * closed: that is the one way readers of those reports found to be heard again. If nothing is heard,
 * it says so, and one press tries again.
 */
import { holdMic, lendMic } from "../../lib/mic-audio";
import type { Heard } from "./follow";
import { ListenError, type FailCode, type Listener, type ListenerEvents } from "./listener";
import { FATAL, Phrases, recognizer, srClass, type Ahead, type SR } from "./recognition";

/** The microphone is let go of when nobody has listened for this long. */
const IDLE_MS = 90_000;
/** What was said between two surahs is still read by the next within this time. */
const CARRY_MS = 15_000;
/** Nothing heard for this long, since a recitation began to listen and since its last words, is said. */
const QUIET_NEW_MS = 9_000;
const QUIET_MS = 12_000;
/** The round starts this long after the cue has been spoken; the cue itself is waited for at most this long. */
const CUE_GAP_MS = 400;
const CUE_MAX_MS = 6_000;
/** Time a round is given to end once it is asked to. */
const LET_GO_MS = 1_500;
/** A round that has not even begun after this long is not coming. */
const STUCK_MS = 3_000;
const USED_KEY = "kunuz-ear";

class Round {
  readonly phrases = new Phrases();
  readonly started = Date.now();
  /** The last time it gave words, or was taken up by a recitation. */
  last = Date.now();
  begun = false;
  heard = false;
  error = "";
  readonly ended: Promise<void>;
  finish: () => void = () => undefined;
  constructor(readonly rec: SR) {
    this.ended = new Promise((r) => (this.finish = r));
  }
}

/** What the page's one round is doing. */
const ear = {
  round: null as Round | null,
  user: null as PhoneListener | null,
  /** The round being closed, if any. */
  closing: null as Promise<void> | null,
  /** Words said since the last recitation stopped reading, and when it did. */
  between: [] as string[],
  since: 0,
  /** The next recitation goes on from the last one, with the words said in between. */
  carry: false,
  used: false,
  idle: undefined as ReturnType<typeof setTimeout> | undefined,
  cue: { text: "", lang: "ar" },
  /** Kept while it is spoken: Safari forgets an utterance nobody holds, and its end never comes. */
  saying: null as SpeechSynthesisUtterance | null,
};

/** What the page says before a new round («Go on»), in its own language. */
export function setCue(text: string, lang: string) {
  ear.cue = { text, lang };
}

/** The next recitation follows this one at once (surah after surah): nothing said in between is lost. */
export function carryOn() {
  ear.carry = true;
}

/** Lets go of the microphone, unless a recitation is listening. */
export function letGo() {
  if (ear.user) return;
  clearTimeout(ear.idle);
  ear.between = [];
  if (ear.round) close(ear.round);
}
lendMic(letGo);

function close(r: Round) {
  ear.round = null;
  quiet(r);
  r.rec.onend = r.finish;
  holdMic(r.ended);
  const done = r.ended.then(() => {
    if (ear.closing === done) ear.closing = null;
  });
  ear.closing = done;
  try {
    r.rec.stop();
  } catch {
    r.finish();
  }
  setTimeout(() => {
    try {
      r.rec.abort();
    } catch {
      // Already ended.
    }
    r.finish();
  }, LET_GO_MS);
}

function quiet(r: Round) {
  r.rec.onresult = r.rec.onerror = r.rec.onend = null;
  r.rec.onstart = r.rec.onaudiostart = r.rec.onspeechstart = null;
}

/** Whether this tab has already had a round: then a new one needs the cue (not before iOS 27). */
function needsCue(): boolean {
  const v = /Version\/(\d+)/.exec(navigator.userAgent);
  if (v && Number(v[1]) < 27) return false;
  try {
    return ear.used || !!sessionStorage.getItem(USED_KEY);
  } catch {
    return ear.used;
  }
}

/** Speaks the cue; false when the browser wants a press first. */
function speakCue(): Promise<boolean> {
  const synth = window.speechSynthesis as SpeechSynthesis | undefined;
  if (!synth || typeof SpeechSynthesisUtterance === "undefined" || !ear.cue.text)
    return Promise.resolve(true);
  return new Promise((r) => {
    const u = new SpeechSynthesisUtterance(ear.cue.text);
    u.lang = ear.cue.lang;
    const done = (ok: boolean) => {
      clearTimeout(timer);
      if (ear.saying === u) ear.saying = null;
      r(ok);
    };
    const timer = setTimeout(() => done(true), CUE_MAX_MS);
    u.onend = () => setTimeout(() => done(true), CUE_GAP_MS);
    u.onerror = (e) => done(e.error !== "not-allowed");
    ear.saying = u;
    if (synth.speaking || synth.pending) synth.cancel();
    synth.speak(u);
  });
}

export class PhoneListener implements Listener {
  readonly engine = "browser" as const;
  private on = false;
  private opened: { ok(): void; no(e: ListenError): void } | null = null;
  private watch: ReturnType<typeof setInterval> | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private failures = 0;
  /** Something was heard since it began to listen, or since the round was changed. */
  private heard = false;
  /** Changes when a round being prepared is no longer wanted. */
  private turn = 0;

  constructor(
    private ev: ListenerEvents,
    private ahead: Ahead,
  ) {}

  open(): Promise<void> {
    if (!srClass()) return Promise.reject(new ListenError("unavailable"));
    this.on = true;
    this.failures = 0;
    clearInterval(this.watch);
    this.watch = setInterval(() => this.check(), 1000);
    return new Promise((ok, no) => {
      this.opened = { ok, no };
      this.take();
    });
  }

  /** Stops reading: the round goes on, for whoever recites next. */
  close() {
    if (!this.on) return;
    this.on = false;
    this.turn++;
    clearTimeout(this.timer);
    clearInterval(this.watch);
    this.opened?.ok();
    this.opened = null;
    this.ev.level(0);
    if (ear.user !== this) return;
    ear.user = null;
    // Stopped before its cue was over: no need to say it any more.
    if (!ear.round && ear.saying) window.speechSynthesis?.cancel();
    ear.since = Date.now();
    ear.between = [];
    const r = ear.round;
    if (!r) return;
    this.sure(r.phrases.rest());
    if (!r.begun && Date.now() - r.started > STUCK_MS) {
      close(r);
      return;
    }
    clearTimeout(ear.idle);
    ear.idle = setTimeout(letGo, IDLE_MS);
  }

  settled() {
    return Promise.resolve();
  }

  destroy() {
    this.close();
  }

  /** The reader says they are reciting and are not heard: a new round, with its cue. */
  renew() {
    if (!this.on) return;
    if (ear.round) close(ear.round);
    this.failures = 0;
    this.ev.trouble("reconnecting");
    this.begin();
  }

  private sure(words: string[]) {
    if (!words.length) return;
    const t = this.ev.now();
    this.ev.heard(words.map((w): Heard => ({ w, t0: t, t1: t })));
  }

  private fail(code: FailCode) {
    const waiting = this.opened;
    this.opened = null;
    this.close();
    if (waiting) waiting.no(new ListenError(code));
    else this.ev.failed(code);
  }

  /** Goes on with the page's round, or starts one. */
  private take() {
    clearTimeout(ear.idle);
    ear.user = this;
    this.heard = false;
    const carried = ear.carry && Date.now() - ear.since < CARRY_MS;
    const between = carried ? ear.between : [];
    ear.carry = false;
    ear.between = [];
    const r = ear.round;
    if (!r) {
      this.sure(between);
      this.begin();
      return;
    }
    r.last = Date.now();
    if (!carried) r.phrases.rest();
    if (r.begun) this.ready();
    this.sure(between);
    const interim = r.phrases.pending();
    if (interim.length) this.ev.interim(interim);
  }

  private ready() {
    this.opened?.ok();
    this.opened = null;
  }

  /** Starts a round; the first of the tab at once, inside the press that asked for it. */
  private begin() {
    clearTimeout(this.timer);
    const turn = ++this.turn;
    const cue = needsCue() ? speakCue() : null;
    if (!cue && !ear.closing) {
      this.start();
      return;
    }
    void Promise.all([cue, ear.closing]).then(([ok]) => {
      if (!this.on || turn !== this.turn || ear.round) return;
      if (ok === false) this.fail("deaf");
      else this.start();
    });
  }

  private start() {
    const rec = recognizer();
    const r = new Round(rec);
    ear.round = r;
    ear.used = true;
    this.heard = false;
    try {
      sessionStorage.setItem(USED_KEY, "1");
    } catch {
      // Only remembered until the page is loaded again.
    }
    rec.onstart = rec.onaudiostart = () => {
      if (!r.begun) r.last = Date.now();
      r.begun = true;
      if (ear.round === r) ear.user?.ready();
    };
    rec.onresult = (e) => {
      if (ear.round !== r) return;
      r.begun = r.heard = true;
      r.last = Date.now();
      const u = ear.user;
      const { sure, interim } = r.phrases.read(
        e.resultIndex,
        e.results,
        u ? u.ahead : () => ({ heard: [], words: [] }),
      );
      if (!u) {
        ear.between.push(...sure);
        return;
      }
      u.said(sure, interim);
    };
    rec.onerror = (e) => (r.error = e.error);
    rec.onend = () => ended(r);
    try {
      rec.start();
    } catch {
      r.error = "start";
      ended(r);
    }
  }

  private said(sure: string[], interim: string[]) {
    this.ready();
    if (!sure.length && !interim.length) return;
    this.heard = true;
    this.failures = 0;
    this.ev.trouble(null);
    this.ev.level(0.35);
    setTimeout(() => this.ev.level(0), 350);
    this.sure(sure);
    if (interim.length) this.ev.interim(interim);
  }

  /** The page's round has ended by itself (a call, Siri, an hour of it, an error). */
  over(r: Round) {
    this.sure(r.phrases.rest());
    const fatal = FATAL[r.error];
    if (fatal) return this.fail(fatal);
    if (r.error === "network" && navigator.onLine === false) {
      this.ev.trouble("offline");
      this.timer = setTimeout(() => this.begin(), 1500);
      return;
    }
    // A round that heard something and then ended starts the count again.
    this.failures = r.heard ? 1 : this.failures + 1;
    if (this.failures > 2)
      return this.fail(
        r.error === "network"
          ? "network"
          : !r.error || r.error === "aborted" || r.error === "no-speech"
            ? "deaf"
            : "start",
      );
    this.ev.trouble("reconnecting");
    this.timer = setTimeout(() => this.begin(), r.heard ? 0 : 400);
  }

  private check() {
    this.ev.passed(this.opened ? 0 : 1);
    const r = ear.round;
    if (this.opened || !r?.begun) return;
    if (Date.now() - r.last >= (this.heard ? QUIET_MS : QUIET_NEW_MS)) this.ev.trouble("quiet");
  }
}

function ended(r: Round) {
  r.finish();
  if (ear.round !== r) return;
  quiet(r);
  ear.round = null;
  if (ear.user) ear.user.over(r);
  else ear.between.push(...r.phrases.rest());
}
