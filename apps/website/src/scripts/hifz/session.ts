/**
 * A live recitation of one passage. It owns what must not be lost: the reader's place and mistakes,
 * the peeks, the time, the recording. Listening itself is done by a listener (live.ts, speech.ts,
 * phone.ts) that can stop, start again or be changed for the other one at any moment.
 *
 * Every button only says what the reader wants now (listening or not); `settle()` then opens or
 * closes the microphone until things are that way. So any order of presses, however fast, ends in
 * the state of the last one, with one microphone open at most.
 */
import { micFree } from "../../lib/mic-audio";
import { LiveAligner, type FollowSnapshot, type Heard } from "./follow";
import { AiListener, liveSupported } from "./live";
import {
  ListenError,
  appleTouch,
  type Engine,
  type FailCode,
  type Listener,
  type ListenerEvents,
  type Trouble,
} from "./listener";
import { PhoneListener } from "./phone";
import { speechSupported } from "./recognition";
import { BrowserListener } from "./speech";
import { Tape } from "./tape";
import { recognize } from "./voice";

/** The longest live session: thirty minutes of listening. */
export const LIVE_MAX_SECONDS = 30 * 60;

export type Phase =
  /** Not started. */
  | "idle"
  /** The microphone is being opened. */
  | "opening"
  | "listening"
  | "paused"
  /** The last words are being checked. */
  | "finishing"
  | "done";

/** Why it is paused: the reader, another sound or place on the page, the screen, or a failure. */
export type PauseReason = "reader" | "elsewhere" | "away" | "error";

export interface LiveEvents {
  /** The words' states changed. */
  update(): void;
  /** The phase, the trouble or the error changed: the buttons are drawn again. */
  change(): void;
  level?(v: number): void;
  /** Every word of the passage was recited (or the session reached its longest): it may end. */
  complete?(timeUp?: boolean): void;
  /** Listening went over from one way to the other. */
  switched?(to: Engine): void;
}

export interface LiveResult {
  /** The recording of the session, when there is one. */
  audio: Blob | null;
  seconds: number;
}

/** What is kept on the device to go on later. */
export interface LiveSnapshot {
  follow: FollowSnapshot;
  seconds: number;
  peeks: number[];
}

/** The end of a session: how long the last words and the last check may take. */
const LAST_WORDS_MS = 12_000;
const CHECK_MS = 15_000;
/** The passage is over this long after its last word (or after everything was reached). */
const END_MS = 1500;
const END_UNSURE_MS = 6000;
/** Opening the microphone takes a moment; after this long a second press means it is stuck. */
const STUCK_MS = 3000;

/**
 * The way of listening until the reader chooses another, on every device. The AI is only ever the
 * reader's own choice: the page neither starts with it nor goes over to it by itself (owner's
 * decision, 2026-12-25).
 */
export const DEFAULT_ENGINE: Engine = "browser";

const MICROPHONE = new Set<FailCode>(["denied", "nomic", "start", "deaf"]);

export type MakeListener = (engine: Engine, ev: ListenerEvents, s: LiveSession) => Listener;
const makeListener: MakeListener = (engine, ev, s) => {
  if (engine === "ai") return new AiListener(ev, s.tape);
  const ahead = () => {
    const a = s.aligner;
    return { heard: a.heard.slice(a.baseH).map((h) => h.w), words: a.words.slice(a.baseW) };
  };
  return appleTouch() ? new PhoneListener(ev, ahead) : new BrowserListener(ev, ahead);
};

export class LiveSession {
  readonly aligner: LiveAligner;
  readonly tape = new Tape();
  /** Words revealed by «a peek». */
  readonly peeks = new Set<number>();
  /** Clips (WAV) around the mistaken words, by word index. */
  readonly clips = new Map<number, Blob>();
  seconds = 0;
  phase: Phase = "idle";
  trouble: Trouble = null;
  /** Why it stopped by itself, until the reader goes on. */
  error: FailCode | null = null;
  reason: PauseReason = "reader";
  waiting = 0;
  engine: Engine;

  private want = false;
  private busy = false;
  private listener: Listener | null = null;
  /** All the listeners used, to end them with the session. */
  private used: Listener[] = [];
  /** Ways of listening that failed in this session (until the reader presses again). */
  private failed = new Set<Engine>();
  private over = false;
  private endTimer: ReturnType<typeof setTimeout> | undefined;
  private endIn = 0;
  private hurry: (() => void) | null = null;
  private pausedAt = 0;
  /** When the microphone was last asked for. */
  private askedAt = 0;

  constructor(
    words: string[],
    private ev: LiveEvents,
    /** The way of listening the reader chose. */
    private chosen: Engine = DEFAULT_ENGINE,
    private supports: Record<Engine, boolean> = { ai: liveSupported(), browser: speechSupported() },
    private make: MakeListener = makeListener,
  ) {
    this.aligner = new LiveAligner(words, (from, to) => this.clipMistakes(from, to));
    this.engine = this.usable(chosen) ?? chosen;
  }

  get active() {
    return this.phase !== "idle" && this.phase !== "done";
  }

  // ---------- what the reader asks for ----------

  /** Starts or goes on listening. Call it from the tap when there is one. */
  start() {
    if (this.over || this.phase === "finishing") return;
    this.error = null;
    this.failed.clear();
    const engine = this.usable(this.chosen);
    if (!engine) {
      this.want = false;
      this.reason = "error";
      this.error = "unavailable";
      this.show();
      return;
    }
    this.engine = engine;
    // Pressed again while the microphone seems stuck opening: it is asked for afresh.
    if (this.busy && this.listener && Date.now() - this.askedAt > STUCK_MS) this.drop();
    this.go();
  }

  /** The reader is reciting and is not heard: listens afresh, from the same place. */
  renew() {
    if (this.phase !== "listening" || !this.listener?.renew) return;
    this.trouble = null;
    this.listener.renew();
    this.ev.change();
  }

  /** Words already said of this passage (at the end of the one before it). */
  begin(words: string[]) {
    if (words.length) this.hear(words.map((w) => ({ w, t0: 0, t1: 0 })));
  }

  /** Lets go of the listener now in use (or being opened). */
  private drop() {
    this.listener?.close();
    this.listener = null;
  }

  private go() {
    this.want = true;
    this.show();
    void this.settle();
  }

  pause(reason: PauseReason = "reader") {
    if (this.over || this.phase === "finishing" || this.phase === "idle") return;
    // What the reader paused stays theirs to go on with.
    if (this.want || reason === "error") {
      this.reason = reason;
      this.pausedAt = Date.now();
    }
    this.want = false;
    clearTimeout(this.endTimer);
    this.endIn = 0;
    this.show();
    void this.settle();
  }

  /** The same button starts, pauses and goes on. */
  toggle() {
    if (this.want) this.pause();
    else this.start();
  }

  /** Back to the page after it was hidden: goes on by itself if it had been listening. */
  comeBack(maxAwayMs: number) {
    if (this.phase === "paused" && this.reason === "away" && Date.now() - this.pausedAt < maxAwayMs)
      this.start();
  }

  /** Changes the way of listening; the reader's place stays. */
  use(engine: Engine) {
    this.chosen = engine;
    if (this.over || this.phase === "finishing" || this.engine === engine) return;
    this.failed.clear();
    const to = this.usable(engine);
    if (!to || to === this.engine) return;
    this.engine = to;
    this.drop();
    this.show();
    void this.settle();
  }

  /** Shows the next word for a moment; counted as a peek. Returns its index (-1 if none). */
  peek(): number {
    const j = this.aligner.next();
    if (j >= 0) this.peeks.add(j);
    return j;
  }

  /** Ends the session: waits a little for the last words, then settles every word. */
  async finish(): Promise<LiveResult> {
    if (this.over || this.phase === "finishing") return { audio: null, seconds: this.seconds };
    this.want = false;
    clearTimeout(this.endTimer);
    this.phase = "finishing";
    this.error = null;
    this.ev.change();
    this.drop();
    const skip = new Promise<void>((r) => (this.hurry = r));
    await Promise.race([Promise.all(this.used.map((l) => l.settled(LAST_WORDS_MS))), skip]);
    if (this.over) return { audio: null, seconds: this.seconds };
    await Promise.race([this.checkAll(), skip, new Promise((r) => setTimeout(r, CHECK_MS))]);
    if (this.over) return { audio: null, seconds: this.seconds };
    this.over = true;
    this.aligner.settleAll();
    const audio = await this.recording();
    for (const l of this.used) l.destroy();
    this.tape.clear();
    this.phase = "done";
    this.ev.update();
    this.ev.change();
    return { audio, seconds: this.seconds };
  }

  /** The reader does not want to wait for the last check. */
  skipWait() {
    this.hurry?.();
  }

  /** Stops without keeping anything. */
  cancel() {
    if (this.over) return;
    this.over = true;
    this.want = false;
    clearTimeout(this.endTimer);
    this.hurry?.();
    for (const l of this.used) l.destroy();
    this.listener = null;
    this.tape.clear();
    this.phase = "done";
  }

  snapshot(): LiveSnapshot {
    return { follow: this.aligner.snapshot(), seconds: Math.round(this.seconds), peeks: [...this.peeks] };
  }

  /** Takes up a kept session; it waits, paused, for the reader to go on. */
  restore(s: LiveSnapshot): boolean {
    if (this.phase !== "idle" || !this.aligner.restore(s.follow)) return false;
    this.seconds = s.seconds;
    for (const p of s.peeks) this.peeks.add(p);
    this.phase = "paused";
    this.reason = "reader";
    return true;
  }

  // ---------- opening and closing the microphone ----------

  private usable(engine: Engine): Engine | null {
    const can = (e: Engine) => this.supports[e] && !this.failed.has(e);
    if (can(engine)) return engine;
    // When the AI cannot go on (its free day is used up), the browser's own does; never the reverse.
    return engine === "ai" && can("browser") ? "browser" : null;
  }

  private show() {
    if (this.over || this.phase === "finishing") return;
    const ready = this.want && this.listener?.engine === this.engine && !this.busy;
    const phase: Phase = this.want ? (ready ? "listening" : "opening") : "paused";
    if (phase !== "listening") this.trouble = null;
    this.phase = phase;
    this.ev.change();
  }

  private async settle() {
    if (this.busy) return;
    this.busy = true;
    while (!this.over && this.phase !== "finishing") {
      if (this.listener && (!this.want || this.listener.engine !== this.engine)) this.drop();
      else if (this.want && !this.listener) {
        const engine = this.engine;
        // The browser's recognition (this session's or an earlier one's) may still be letting go of
        // the microphone.
        // The iPhone's waits for that itself: its cue has to be spoken inside the press (phone.ts).
        const free = engine === "browser" && appleTouch() ? null : micFree();
        if (free) {
          await free;
          if (this.engine !== engine || !this.want) continue;
        }
        const l = this.make(engine, this.events(engine), this);
        this.used.push(l);
        this.listener = l;
        this.askedAt = Date.now();
        try {
          await l.open();
        } catch (e) {
          // Let go of in the meantime: its failure no longer matters.
          if (this.listener !== l) continue;
          this.drop();
          if (this.want) this.cannot(engine, e instanceof ListenError ? e.code : "start");
        }
      } else break;
    }
    this.busy = false;
    this.show();
  }

  /** A way of listening has failed: the other one takes over, or the session waits for the reader. */
  private cannot(engine: Engine, code: FailCode) {
    this.failed.add(engine);
    // When it is the microphone itself (refused, taken by a call, silent), the browser's own
    // recognition would fare no better.
    const other = engine === "ai" && MICROPHONE.has(code) ? null : this.usable(this.engine);
    if (other && other !== engine) {
      // It stays with the one that works, also after a pause.
      this.chosen = other;
      this.engine = other;
      this.ev.switched?.(other);
      this.show();
      return;
    }
    this.want = false;
    this.reason = "error";
    this.error = code;
  }

  private events(engine: Engine): ListenerEvents {
    const live = () => !this.over;
    return {
      now: () => this.seconds,
      passed: (n) => {
        if (!live()) return;
        this.seconds += n;
        if (this.seconds >= LIVE_MAX_SECONDS && this.phase !== "finishing") this.ev.complete?.(true);
      },
      heard: (words) => {
        if (live()) this.hear(words);
      },
      interim: (words) => {
        if (!live()) return;
        this.aligner.preview(words);
        this.changed();
      },
      lost: (a, b) => {
        if (live()) this.aligner.gap(a, b);
      },
      level: (v) => {
        if (live()) this.ev.level?.(v);
      },
      waiting: (n) => {
        if (!live()) return;
        this.waiting = n;
        this.ev.change();
      },
      trouble: (t) => {
        if (!live() || this.phase !== "listening" || t === this.trouble) return;
        this.trouble = t;
        this.ev.change();
      },
      failed: (code) => {
        if (!live() || this.phase === "finishing" || this.engine !== engine || !this.listener) return;
        this.drop();
        this.cannot(engine, code);
        this.show();
        void this.settle();
      },
    };
  }

  private hear(words: Heard[]) {
    this.aligner.add(words);
    this.changed();
  }

  private changed() {
    this.ev.update();
    if (this.phase === "finishing" || !this.want) return;
    // The last word recited right ends the session after a moment. When every word was reached but
    // the last ones not clearly, it waits for a longer silence: the reader may still be reciting.
    const a = this.aligner;
    const wait = a.reachedEnd() ? END_MS : a.next() < 0 ? END_UNSURE_MS : 0;
    if (wait && wait === this.endIn && wait === END_MS) return;
    clearTimeout(this.endTimer);
    this.endIn = wait;
    if (!wait) return;
    this.endTimer = setTimeout(() => {
      this.endIn = 0;
      this.ev.complete?.();
    }, wait);
  }

  // ---------- the end ----------

  /**
   * The whole recitation checked again at once (when it was all kept): recognition with the full
   * context is more accurate than part by part. Left out when every word reached was right: there
   * is nothing to correct, and the free daily allowance is for reciting. Its reading is kept when
   * it finds at least as many right words as the live one.
   */
  private async checkAll() {
    const a = this.aligner;
    if (!this.tape.whole || this.tape.seconds < 1 || this.used.some((l) => l.engine !== "ai")) return;
    if (this.failed.has("ai") || a.heard.some((h) => h.t0 < 0)) return;
    if (!a.states.some((s) => s === "wrong" || s === "missing") && !a.gaps.length) return;
    const heard: Heard[] = [];
    const parts = this.tape.parts(45);
    const answers = new Array<Heard[] | null>(parts.length).fill(null);
    let next = 0;
    const worker = async () => {
      while (next < parts.length && !this.over) {
        const i = next++;
        const p = parts[i]!;
        try {
          const r = await recognize(p.wav);
          answers[i] = r.words.map(([w, t0, t1]) => ({ w, t0: p.t + t0, t1: p.t + t1 }));
        } catch {
          return;
        }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    if (this.over || answers.some((x) => x === null)) return;
    for (const x of answers) heard.push(...x!);
    if (!heard.length) return;
    const ok = (s: string[]) => s.filter((x) => x === "ok").length;
    const fresh = new LiveAligner(a.words);
    fresh.add(heard);
    if (ok(fresh.states) < ok(a.states)) return;
    a.heard = fresh.heard;
    a.states = fresh.states;
    a.heardOf = fresh.heardOf;
    a.baseW = 0;
    a.baseH = 0;
    a.gaps.length = 0;
    this.clips.clear();
    this.clipMistakes(0, a.words.length);
  }

  private async recording(): Promise<Blob | null> {
    const ai = this.used.filter((l): l is AiListener => l instanceof AiListener);
    if (ai.length === 1) {
      const one = await ai[0]!.recording();
      if (one) return one;
    }
    return this.tape.all();
  }

  /** The time (seconds) around a word, for its clip. */
  private span(j: number): [number, number] | null {
    const a = this.aligner;
    const h = a.heardOf[j]!;
    if (h >= 0 && a.heard[h]) return [a.heard[h].t0 - 0.45, a.heard[h].t1 + 0.45];
    let prev = -1;
    for (let x = j - 1; x >= 0; x--)
      if (a.heardOf[x]! >= 0) {
        prev = a.heardOf[x]!;
        break;
      }
    let next = -1;
    for (let x = j + 1; x < a.words.length; x++)
      if (a.heardOf[x]! >= 0) {
        next = a.heardOf[x]!;
        break;
      }
    const t0 = prev >= 0 ? a.heard[prev]!.t1 - 0.8 : next >= 0 ? a.heard[next]!.t0 - 2 : -1;
    const t1 = next >= 0 ? a.heard[next]!.t0 + 0.4 : prev >= 0 ? a.heard[prev]!.t1 + 1.5 : -1;
    if (t0 < -0.5 || t1 <= t0) return null;
    return [t0, Math.min(t1, t0 + 5)];
  }

  private clipMistakes(from: number, to: number) {
    for (let j = from; j < to; j++) {
      const s = this.aligner.states[j];
      if ((s !== "wrong" && s !== "missing") || this.clips.has(j)) continue;
      const sp = this.span(j);
      const clip = sp && this.tape.clip(sp[0], sp[1]);
      if (clip) this.clips.set(j, clip);
    }
  }
}
