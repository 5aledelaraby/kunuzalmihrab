/**
 * The browser's own speech recognition (Web Speech API), as both ways of using it see it: speech.ts
 * (Chrome, Safari on a Mac) and phone.ts (iPhone and iPad).
 */
import { align, sameWord } from "./align";
import type { FailCode } from "./listener";

export interface Result {
  isFinal: boolean;
  length: number;
  [k: number]: { transcript: string };
}
export interface SR {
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
type SRClass = new () => SR;
export const srClass = (): SRClass | undefined =>
  typeof window === "undefined"
    ? undefined
    : ((window as unknown as { SpeechRecognition?: SRClass; webkitSpeechRecognition?: SRClass })
        .SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: SRClass }).webkitSpeechRecognition);

export const speechSupported = () => !!srClass();

/** A recognizer that hears Arabic, goes on through silences and shows the words as they are said. */
export function recognizer(): SR {
  const rec = new (srClass()!)();
  rec.lang = "ar-SA";
  rec.continuous = true;
  rec.interimResults = true;
  // Several guesses per phrase: the one that fits the passage where the reader is wins.
  rec.maxAlternatives = 4;
  return rec;
}

/** Errors no new round will put right. */
export const FATAL: Record<string, FailCode> = {
  "not-allowed": "denied",
  "service-not-allowed": "unavailable",
  "language-not-supported": "unavailable",
};

/** The passage's words ahead of the reader, and what was heard but is not settled yet. */
export type Ahead = () => { heard: string[]; words: string[] };

export const words = (t: string) => t.split(/\s+/).filter(Boolean);

/** Of the recognizer's guesses for a phrase, the one matching most words of the passage ahead. */
export function bestGuess(x: Result, ahead: Ahead, tail: (t: string) => string = (t) => t): string {
  const { heard, words: next } = ahead();
  let pick = x[0]?.transcript ?? "";
  let top = -1;
  for (let k = 0; k < x.length; k++) {
    const t = x[k]?.transcript ?? "";
    const ok = align(heard.concat(words(tail(t))), next, { open: true }).states.filter(
      (s) => s === "ok",
    ).length;
    if (ok > top) {
      top = ok;
      pick = t;
    }
  }
  return pick;
}

/** After this silence, words that have nothing in common with the last ones are a new phrase. */
const PAUSE_MS = 700;

/** How many of the first `k` words are the same. */
const alike = (a: string[], b: string[], k: number) => {
  let n = 0;
  for (let i = 0; i < k; i++) if (sameWord(a[i]!, b[i]!)) n++;
  return n;
};

/**
 * Safari's text of a phrase, as it grows. After a pause it may begin afresh with the next words only
 * (what came before is dropped, never marked final), and the final text may be the last words or all
 * of them. This gives each word once.
 */
export class Phrases {
  /** Words of the phrase being said, and how many of them were already given (or left out). */
  private now: string[] = [];
  private taken = 0;
  /** Words of the same result given before its text began afresh. */
  private before: string[] = [];
  private index = 0;
  private at = 0;

  /** The words said for good, and those still being said. */
  read(
    from: number,
    results: ArrayLike<Result>,
    ahead: Ahead,
    at = Date.now(),
  ): { sure: string[]; interim: string[] } {
    const sure: string[] = [];
    for (let i = from; i < results.length; i++) {
      const x = results[i]!;
      if (i < this.index) continue;
      if (i > this.index) {
        // The one before it was never confirmed.
        sure.push(...this.rest());
        this.begin(i);
      }
      const said = this.after(words(x.isFinal ? bestGuess(x, ahead) : (x[0]?.transcript ?? "")));
      if (x.isFinal) {
        // The final text may be only what was said since it last began afresh.
        if (this.afresh(said, at)) sure.push(...this.rest(), ...said);
        else sure.push(...said.slice(this.taken));
        this.begin(i + 1);
        continue;
      }
      if (this.afresh(said, at)) {
        sure.push(...this.rest());
        this.before.push(...this.now);
        this.taken = 0;
      }
      this.now = said;
    }
    this.at = at;
    return { sure, interim: this.pending() };
  }

  /** The words still being said that were not given yet. */
  pending(): string[] {
    return this.now.slice(this.taken);
  }

  /** The words not given yet; they count as given from now on. */
  rest(): string[] {
    const w = this.pending();
    this.taken = this.now.length;
    return w;
  }

  private begin(i: number) {
    this.index = i;
    this.now = [];
    this.taken = 0;
    this.before = [];
  }

  /** The words after those given before the text began afresh, when it holds them again. */
  private after(said: string[]): string[] {
    const n = this.before.length;
    if (!n || said.length < n) return said;
    const k = Math.min(4, n);
    return alike(said, this.before, k) >= k * 0.75 ? said.slice(n) : said;
  }

  private afresh(said: string[], at: number): boolean {
    const was = this.now;
    if (!was.length) return false;
    if (was.length >= 3 && said.length <= was.length / 2) return true;
    if (!said.length) return true;
    const k = Math.min(3, was.length, said.length);
    return alike(was, said, k) === 0 && (at - this.at >= PAUSE_MS || said.length < was.length);
  }
}
