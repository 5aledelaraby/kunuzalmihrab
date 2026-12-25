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
import { holdMic, keepRound, lendMic, micFree } from "../../lib/mic-audio";
import { hushCue, markRound, needsCue, speakCue } from "../../lib/web-speech";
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
/** Time a round is given to end once it is asked to. */
const LET_GO_MS = 1_500;
/** A round that has not even begun after this long is not coming. */
const STUCK_MS = 3_000;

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
  idle: undefined as ReturnType<typeof setTimeout> | undefined,
  cue: { text: "", lang: "ar" },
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
    if (!ear.round) hushCue();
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
    const searching = micFree();
    const cue = needsCue() ? speakCue(ear.cue.text, ear.cue.lang) : null;
    if (!cue && !ear.closing && !searching) {
      this.start();
      return;
    }
    void Promise.all([cue, ear.closing, searching]).then(([ok]) => {
      if (!this.on || turn !== this.turn || ear.round) return;
      if (ok === false) this.fail("deaf");
      else this.start();
    });
  }

  private start() {
    const rec = recognizer();
    const r = new Round(rec);
    ear.round = r;
    markRound();
    this.heard = false;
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

/** The search by voice (voice-search.ts) hears with the page's round while there is one, and leaves it open. */
keepRound((said, failed) => {
  // A round that never gave a word may be a deaf one.
  if (!ear.round?.heard || ear.user) return null;
  const listener = new PhoneListener(
    {
      now: () => 0,
      passed: () => undefined,
      heard: (ws) =>
        said(
          ws.map((x) => x.w),
          [],
        ),
      interim: (ws) => said([], ws),
      lost: () => undefined,
      level: () => undefined,
      waiting: () => undefined,
      trouble: () => undefined,
      failed,
    },
    () => ({ heard: [], words: [] }),
  );
  listener.open().catch(failed);
  return () => listener.close();
});
