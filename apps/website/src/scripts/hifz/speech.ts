/**
 * The instant engine for live recitation: the browser's own speech recognition (Web Speech API;
 * Google's service in Chrome, Apple's in Safari). Words appear as they are spoken, with no cost to
 * the site, but less accurately on recitation than the AI engine (live.ts), and with no recording.
 * It offers the same surface as LiveSession, so the live panel works with either.
 */
import { align } from "./align";
import { LiveAligner, type Heard, type LiveEvents, type LiveResult } from "./live";
import { ReciteError } from "./voice";

interface SR {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult:
    | ((e: {
        resultIndex: number;
        results: ArrayLike<{ isFinal: boolean; length: number; [k: number]: { transcript: string } }>;
      }) => void)
    | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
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

export class BrowserSession {
  readonly aligner: LiveAligner;
  readonly peeks = new Set<number>();
  readonly clips = new Map<number, Blob>();
  paused = false;
  running = false;
  private rec: SR | null = null;
  private done = 0;
  /** The final text of this round of recognition (Chrome on Android repeats it in each result). */
  private said = "";
  private started = 0;
  private spent = 0;

  constructor(
    passage: string[],
    private ev: LiveEvents,
  ) {
    this.aligner = new LiveAligner(passage);
  }

  get seconds() {
    return (this.spent + (this.running && !this.paused ? Date.now() - this.started : 0)) / 1000;
  }

  async start() {
    const Rec = srClass();
    if (!Rec) throw new ReciteError("unavailable");
    const rec = new Rec();
    rec.lang = "ar-SA";
    rec.continuous = true;
    rec.interimResults = true;
    // Several guesses per phrase: the one that fits the passage where the reader is wins.
    rec.maxAlternatives = 4;
    rec.onresult = (e) => {
      if (!this.running || this.paused) return;
      const at = this.seconds;
      const fresh: Heard[] = [];
      let interim: string[] = [];
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]!;
        if (r.isFinal && i >= this.done) {
          const ws = this.newWords(this.best(r));
          for (const w of ws) fresh.push({ w, t0: at, t1: at });
          this.done = i + 1;
        } else if (!r.isFinal) interim = interim.concat(this.newWords(r[0]?.transcript ?? "", false));
      }
      if (fresh.length) this.aligner.add(fresh);
      // Words still being spoken are shown at once, without settling anything.
      if (interim.length) {
        const a = this.aligner;
        const hs = a.heard
          .slice(a.baseH)
          .map((h) => h.w)
          .concat(interim);
        const r = align(hs, a.words.slice(a.baseW), { open: true });
        r.states.forEach((s, j) => {
          a.states[a.baseW + j] = s;
          const h = r.heardOf[j]!;
          a.heardOf[a.baseW + j] = h >= 0 && a.baseH + h < a.heard.length ? a.baseH + h : -1;
        });
      }
      this.ev.update();
      if (this.aligner.next() < 0) this.ev.complete?.();
    };
    rec.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      this.ev.error?.(e.error === "not-allowed" || e.error === "service-not-allowed" ? "mic" : "network");
    };
    // Browsers end recognition after a silence; it starts again while the session runs.
    rec.onend = () => {
      this.done = 0;
      this.said = "";
      if (this.running && !this.paused) {
        try {
          rec.start();
        } catch {
          // already started
        }
      }
    };
    this.rec = rec;
    this.started = Date.now();
    this.running = true;
    rec.start();
  }

  /** The words not heard before in this round (Chrome on Android repeats earlier text). */
  private newWords(text: string, final = true): string[] {
    const t = text.trim();
    let rest = t;
    if (this.said && t.startsWith(this.said)) rest = t.slice(this.said.length);
    if (final) this.said = t.startsWith(this.said) ? t : `${this.said} ${t}`.trim();
    return words(rest);
  }

  /** Of the recognizer's guesses for a phrase, the one matching most words of the passage ahead. */
  private best(r: { length: number; [k: number]: { transcript: string } }): string {
    const a = this.aligner;
    const before = a.heard.slice(a.baseH).map((h) => h.w);
    const ahead = a.words.slice(a.baseW);
    let pick = r[0]?.transcript ?? "";
    let top = -1;
    for (let k = 0; k < r.length; k++) {
      const t = r[k]?.transcript ?? "";
      const tail = this.said && t.trim().startsWith(this.said) ? t.trim().slice(this.said.length) : t;
      const res = align(before.concat(words(tail)), ahead, { open: true });
      const ok = res.states.filter((x) => x === "ok").length;
      if (ok > top) {
        top = ok;
        pick = t;
      }
    }
    return pick;
  }

  pause() {
    if (!this.running || this.paused) return;
    this.spent += Date.now() - this.started;
    this.paused = true;
    this.rec?.stop();
  }

  resume() {
    if (!this.running || !this.paused) return;
    this.paused = false;
    this.started = Date.now();
    try {
      this.rec?.start();
    } catch {
      // already started
    }
  }

  peek(): number {
    const j = this.aligner.next();
    if (j >= 0) this.peeks.add(j);
    return j;
  }

  async finish(): Promise<LiveResult> {
    const seconds = this.seconds;
    this.running = false;
    this.rec?.stop();
    this.aligner.settleAll();
    this.ev.update();
    return { audio: null, seconds };
  }

  cancel() {
    this.running = false;
    try {
      this.rec?.abort();
    } catch {
      // already stopped
    }
  }
}
