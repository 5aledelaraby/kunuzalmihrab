/**
 * Listening with the browser's own speech recognition («فوري»; Web Speech API: Google's service in
 * Chrome, Apple's in Safari). Words appear as they are spoken, with no cost to the site, but less
 * accurately on recitation than the AI (live.ts), and with no recording.
 *
 * Browsers end recognition by themselves (after a silence, after a minute or so, when the network
 * blinks), so listening is a chain of rounds: a new one starts as soon as one ends, and the words
 * still being spoken when it ended are kept. When new rounds hear nothing it says so, and the
 * session goes on with the AI: on iPhone and iPad that is after the first round, because Safari's
 * later ones open the microphone and hear nothing (WebKit bug 321436, iOS 27).
 */
import { holdMic } from "../../lib/mic-audio";
import { align } from "./align";
import type { Heard } from "./follow";
import { ListenError, appleTouch, type FailCode, type Listener, type ListenerEvents } from "./listener";

interface SR {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onstart: (() => void) | null;
  onaudiostart: (() => void) | null;
  onspeechstart: (() => void) | null;
  onresult: ((e: { resultIndex: number; results: ArrayLike<Result> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
interface Result {
  isFinal: boolean;
  length: number;
  [k: number]: { transcript: string };
}
type SRClass = new () => SR;
const srClass = (): SRClass | undefined =>
  typeof window === "undefined"
    ? undefined
    : ((window as unknown as { SpeechRecognition?: SRClass; webkitSpeechRecognition?: SRClass })
        .SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: SRClass }).webkitSpeechRecognition);

export const speechSupported = () => !!srClass();

const words = (t: string) => t.split(/\s+/).filter(Boolean);

/** A round that gives no sign of life for this long is ended and another one started. */
const QUIET_MS = 10_000;
/** Rounds in a row that heard nothing before the session is told. */
const EMPTY = 4;
/** Time a round is given to hand over its last words once it is asked to stop. */
const LAST_WORDS_MS = 1500;

const FATAL: Record<string, FailCode> = {
  "not-allowed": "denied",
  "service-not-allowed": "unavailable",
  "language-not-supported": "unavailable",
};

/** One run of the browser's recognition, from start to end. */
class Round {
  done = 0;
  /** The final text of this round (Chrome on Android repeats it in each result). */
  said = "";
  /** Words not final yet. */
  interim: string[] = [];
  heard = false;
  error = "";
  started = Date.now();
  last = Date.now();
  /** Resolves when the browser has let go of the microphone. */
  readonly ended: Promise<void>;
  finish: () => void = () => undefined;
  constructor(readonly rec: SR) {
    this.ended = new Promise((r) => (this.finish = r));
  }

  /** The words not heard before in this round. */
  fresh(text: string, final = true): string[] {
    const t = text.trim();
    let rest = t;
    if (this.said && t.startsWith(this.said)) rest = t.slice(this.said.length);
    if (final) this.said = t.startsWith(this.said) ? t : `${this.said} ${t}`.trim();
    return words(rest);
  }
}

const abort = (r: Round) => {
  try {
    r.rec.abort();
  } catch {
    // Already ended.
  }
};

export class BrowserListener implements Listener {
  readonly engine = "browser" as const;
  private on = false;
  private round: Round | null = null;
  /** The round that was asked to stop and may still give its last words. */
  private closing: Round | null = null;
  private empty = 0;
  private failures: Record<string, number> = {};
  private timer: ReturnType<typeof setTimeout> | undefined;
  private watch: ReturnType<typeof setInterval> | undefined;
  private opened: { ok(): void; no(e: ListenError): void } | null = null;
  private ended: (() => void)[] = [];
  private gone = false;

  constructor(
    private ev: ListenerEvents,
    /** The passage's words ahead of the reader, and what was heard but is not settled yet. */
    private ahead: () => { heard: string[]; words: string[] },
    private oneRound = appleTouch(),
  ) {}

  open(): Promise<void> {
    if (!srClass()) return Promise.reject(new ListenError("unavailable"));
    this.on = true;
    this.empty = 0;
    this.failures = {};
    clearInterval(this.watch);
    this.watch = setInterval(() => this.check(), 1000);
    return new Promise((ok, no) => {
      this.opened = { ok, no };
      this.next(0);
    });
  }

  close() {
    this.on = false;
    clearTimeout(this.timer);
    clearInterval(this.watch);
    this.opened?.ok();
    this.opened = null;
    const r = this.round;
    this.round = null;
    this.ev.level(0);
    if (!r) return;
    this.closing = r;
    holdMic(r.ended);
    try {
      r.rec.stop();
    } catch {
      this.over(r);
    }
    setTimeout(() => {
      if (this.closing === r) {
        abort(r);
        this.over(r);
      }
      r.finish();
    }, LAST_WORDS_MS);
  }

  async settled(ms: number) {
    if (!this.closing) return;
    await Promise.race([
      new Promise<void>((r) => this.ended.push(r)),
      new Promise<void>((r) => setTimeout(r, ms)),
    ]);
  }

  destroy() {
    this.gone = true;
    const r = this.round ?? this.closing;
    this.close();
    this.closing = null;
    // Its last words are not waited for: the microphone is let go of at once.
    if (r) abort(r);
  }

  private fail(code: FailCode) {
    const waiting = this.opened;
    this.opened = null;
    this.on = false;
    clearTimeout(this.timer);
    clearInterval(this.watch);
    if (waiting) waiting.no(new ListenError(code));
    else this.ev.failed(code);
  }

  /** Starts a round once the last one has really ended (the first, inside the tap that asked for it). */
  private next(delay: number) {
    clearTimeout(this.timer);
    const go = () => {
      if (!this.on || this.round) return;
      if (this.closing) this.ended.push(go);
      else this.begin();
    };
    if (delay) this.timer = setTimeout(go, delay);
    else go();
  }

  private begin() {
    const Rec = srClass()!;
    const rec = new Rec();
    rec.lang = "ar-SA";
    rec.continuous = true;
    rec.interimResults = true;
    // Several guesses per phrase: the one that fits the passage where the reader is wins.
    rec.maxAlternatives = 4;
    const r = new Round(rec);
    const alive = () => {
      r.last = Date.now();
      if (this.round !== r) return;
      this.opened?.ok();
      this.opened = null;
    };
    rec.onstart = alive;
    rec.onaudiostart = alive;
    rec.onspeechstart = alive;
    rec.onresult = (e) => {
      if (this.gone || (this.round !== r && this.closing !== r)) return;
      alive();
      this.result(r, e.resultIndex, e.results);
    };
    rec.onerror = (e) => (r.error = e.error);
    rec.onend = () => {
      this.over(r);
      r.finish();
    };
    this.round = r;
    try {
      rec.start();
    } catch {
      r.error = "start";
      this.over(r);
    }
  }

  private result(r: Round, from: number, results: ArrayLike<Result>) {
    const t = this.ev.now();
    const sure: Heard[] = [];
    r.interim = [];
    for (let i = from; i < results.length; i++) {
      const x = results[i]!;
      if (x.isFinal && i >= r.done) {
        for (const w of r.fresh(this.best(r, x))) sure.push({ w, t0: t, t1: t });
        r.done = i + 1;
      } else if (!x.isFinal) r.interim.push(...r.fresh(x[0]?.transcript ?? "", false));
    }
    if (sure.length || r.interim.length) {
      r.heard = true;
      this.empty = 0;
      this.failures = {};
      this.ev.trouble(null);
      this.ev.level(0.35);
      setTimeout(() => this.ev.level(0), 350);
    }
    if (sure.length) this.ev.heard(sure);
    if (r.interim.length) this.ev.interim(r.interim);
  }

  /** Of the recognizer's guesses for a phrase, the one matching most words of the passage ahead. */
  private best(r: Round, x: Result): string {
    const { heard, words: ahead } = this.ahead();
    let pick = x[0]?.transcript ?? "";
    let top = -1;
    for (let k = 0; k < x.length; k++) {
      const t = x[k]?.transcript ?? "";
      const tail = r.said && t.trim().startsWith(r.said) ? t.trim().slice(r.said.length) : t;
      const ok = align(heard.concat(words(tail)), ahead, { open: true }).states.filter(
        (s) => s === "ok",
      ).length;
      if (ok > top) {
        top = ok;
        pick = t;
      }
    }
    return pick;
  }

  /** A round has ended: its last words are kept, and another one starts while listening is wanted. */
  private over(r: Round) {
    const closing = this.closing === r;
    if (!closing && this.round !== r) return;
    if (closing) this.closing = null;
    else this.round = null;
    r.finish();
    r.rec.onresult = r.rec.onerror = r.rec.onend = null;
    r.rec.onstart = r.rec.onaudiostart = r.rec.onspeechstart = null;
    if (this.gone) return;
    // Words shown but never confirmed (Safari ends without confirming them): they were said.
    if (r.interim.length) {
      const t = this.ev.now();
      this.ev.heard(r.interim.map((w) => ({ w, t0: t, t1: t })));
      r.interim = [];
    }
    const waiting = this.ended.splice(0);
    if (closing) {
      waiting.forEach((f) => f());
      return;
    }
    if (!this.on) return;
    if (FATAL[r.error]) return this.fail(FATAL[r.error]!);
    if (r.error === "network" && typeof navigator !== "undefined" && navigator.onLine === false) {
      this.ev.trouble("offline");
      this.next(1500);
      return;
    }
    if (r.error && r.error !== "no-speech" && r.error !== "aborted") {
      const n = (this.failures[r.error] = (this.failures[r.error] ?? 0) + 1);
      if (n >= 3) return this.fail(r.error === "network" ? "network" : "start");
      this.ev.trouble("reconnecting");
      this.next(400 * n);
      return;
    }
    if (this.oneRound) return this.fail("deaf");
    if (!r.heard) {
      this.empty++;
      if (this.empty >= EMPTY) return this.fail("deaf");
    }
    // A round that ended almost as it began is not hurried into another.
    this.next(r.heard || Date.now() - r.started > 2000 ? 0 : 400 * 2 ** this.empty);
  }

  private check() {
    const r = this.round;
    if (!r || !this.on) return;
    this.ev.passed(this.opened ? 0 : 1);
    if (this.opened || Date.now() - r.last < QUIET_MS) return;
    abort(r);
    // The browser may never say that it ended.
    setTimeout(() => this.over(r), 500);
    r.last = Date.now();
  }
}
