/**
 * A stand-in for the browser's speech recognition, for the tests: `say()` makes the reader speak, and
 * each engine behaves as the real one was seen to.
 *  - chrome: rounds end after a silence; a new round hears again.
 *  - iphone: the first round hears; every later one opens the microphone and hears nothing, then
 *    ends with "aborted" (WebKit bug 321436, iOS 27), its last words never marked final.
 *  - blocked: every start is refused (home-screen apps, in-app browsers, dictation switched off).
 *  - offline: every round ends at once with "network".
 */
export type Kind = "chrome" | "iphone" | "blocked" | "offline" | "frozen";

interface Result {
  isFinal: boolean;
  length: number;
  [k: number]: { transcript: string };
}

export interface Mic {
  kind: Kind;
  /** Rounds started so far, and how many are open now. */
  rounds: number;
  open: number;
  maxOpen: number;
  say(text: string, final?: boolean): void;
  Rec: new () => unknown;
}

export function fakeRecognition(kind: Kind, silenceMs = 5000): Mic {
  let live: Fake | null = null;
  const nowHearing = (r: Fake) => (live = r);
  class Fake {
    lang = "";
    continuous = false;
    interimResults = false;
    maxAlternatives = 1;
    onstart: (() => void) | null = null;
    onaudiostart: (() => void) | null = null;
    onspeechstart: (() => void) | null = null;
    onresult: ((e: { resultIndex: number; results: Result[] }) => void) | null = null;
    onerror: ((e: { error: string }) => void) | null = null;
    onend: (() => void) | null = null;
    private on = false;
    private deaf = false;
    private results: Result[] = [];
    private quiet: ReturnType<typeof setTimeout> | undefined;
    start() {
      if (this.on) throw new DOMException("already started", "InvalidStateError");
      this.on = true;
      mic.rounds++;
      mic.open++;
      mic.maxOpen = Math.max(mic.maxOpen, mic.open);
      this.results = [];
      this.deaf = mic.kind === "frozen" || (mic.kind === "iphone" && mic.rounds > 1);
      if (mic.kind === "blocked" || mic.kind === "offline") {
        setTimeout(() => this.end(mic.kind === "blocked" ? "service-not-allowed" : "network"), 20);
        return;
      }
      nowHearing(this);
      setTimeout(() => {
        if (!this.on) return;
        this.onstart?.();
        this.onaudiostart?.();
        if (mic.kind !== "frozen") this.wait(this.deaf ? 20_000 : silenceMs);
      }, 30);
    }
    private wait(ms: number) {
      clearTimeout(this.quiet);
      this.quiet = setTimeout(() => this.end(this.deaf ? "aborted" : ""), ms);
    }
    private end(error = "") {
      if (!this.on) return;
      clearTimeout(this.quiet);
      this.on = false;
      mic.open--;
      if (live === this) live = null;
      if (error) this.onerror?.({ error });
      this.onend?.();
    }
    hear(text: string, final: boolean) {
      if (this.deaf || !this.on) return;
      this.onspeechstart?.();
      const last = this.results[this.results.length - 1];
      const r: Result = { isFinal: final && mic.kind !== "iphone", length: 1, 0: { transcript: text } };
      if (last && !last.isFinal) this.results[this.results.length - 1] = r;
      else this.results.push(r);
      this.onresult?.({ resultIndex: this.results.length - 1, results: this.results });
      this.wait(silenceMs);
    }
    stop() {
      if (this.on) setTimeout(() => this.end(this.deaf ? "aborted" : ""), 30);
    }
    abort() {
      if (this.on) setTimeout(() => this.end("aborted"), 5);
    }
  }
  const mic: Mic = {
    kind,
    rounds: 0,
    open: 0,
    maxOpen: 0,
    say: (text, final = true) => live?.hear(text, final),
    Rec: Fake,
  };
  return mic;
}
