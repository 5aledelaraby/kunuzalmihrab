/**
 * Saying what to look for instead of typing it: one phrase, for the search box of a list
 * (search-list.ts), heard by the browser's own speech recognition, at no cost to the site.
 *  - A surah that is playing waits while it listens, and goes on afterwards.
 *  - It ends by itself after the phrase; a second press, typing, or closing the list ends it too.
 *  - iPhone and iPad from iOS 27: the browser's recognition hears once in a tab, and the live recitation
 *    needs that once (hifz/phone.ts). So the phrase is recorded and the site turns it into text
 *    (voice-clip.ts); a round that the recitation keeps open is shared instead.
 */
import { freeMic, hearWithRound, holdMic, micFree } from "../lib/mic-audio";
import { hearsOnce, speechSupported, srClass, type SR } from "../lib/web-speech";
import { VoiceClip, clipSupported, clipText } from "./voice-clip";

/** Why nothing came of it. */
export type VoiceProblem = "denied" | "unavailable" | "silent";

export interface VoiceEvents {
  /** The microphone is open: time to speak. */
  listening(): void;
  /** The phrase is over and its words are being worked out. */
  thinking(): void;
  /** What was heard so far, the likeliest first; `final` once, at the end of the phrase. */
  heard(guesses: string[], final: boolean): void;
  /** It has stopped listening. */
  done(problem: VoiceProblem | null): void;
}

/** The phrase is over when its words have not changed for this long. */
const PHRASE_MS = 1_800;
/** Nothing said for this long: it stops. */
const SILENT_MS = 8_000;
/** Time a round has to end once it is asked to. */
const LET_GO_MS = 1_200;

/** The page's language as recognizers know it: Apple's Arabic is ar-SA alone. */
const SPOKEN: Record<string, string> = {
  ar: "ar-SA",
  bn: "bn-BD",
  en: "en-US",
  es: "es-ES",
  fa: "fa-IR",
  fr: "fr-FR",
  id: "id-ID",
  it: "it-IT",
  ms: "ms-MY",
  nl: "nl-NL",
  pt: "pt-BR",
  ru: "ru-RU",
  sq: "sq-AL",
  sw: "sw-KE",
  th: "th-TH",
  tr: "tr-TR",
  ur: "ur-PK",
  vi: "vi-VN",
  zh: "zh-CN",
};
const PROBLEMS: Record<string, VoiceProblem> = {
  "not-allowed": "denied",
  "service-not-allowed": "unavailable",
  "language-not-supported": "unavailable",
  "audio-capture": "unavailable",
  network: "unavailable",
};

const player = (action: "play" | "pause") =>
  window.dispatchEvent(new CustomEvent("kunuz:control", { detail: { action } }));
/** Whatever else on the page makes sound or listens stops for it (scripts/hifz.ts). */
const announce = (stop: (() => void) | null) =>
  window.dispatchEvent(new CustomEvent("kunuz:voice", { detail: { stop } }));

export const voiceSearchSupported = () => (hearsOnce() ? clipSupported() : speechSupported());

let current: VoiceSearch | null = null;
/** One at a time. */
const takeOver = (next: VoiceSearch) => {
  current?.cancel();
  current = next;
};

export class VoiceSearch {
  /** It still wants to hear. */
  private wants = true;
  private open = true;
  private rec: SR | null = null;
  private clip: VoiceClip | null = null;
  private leave: (() => void) | null = null;
  private guesses: string[] = [];
  private timer: ReturnType<typeof setTimeout> | undefined;
  private wasPlaying = false;
  /** Ended by a second press: there is nothing to explain. */
  private stopped = false;
  private released: () => void = () => undefined;
  /** The microphone is free again, and the surah goes on. */
  readonly over = new Promise<void>((r) => (this.released = r));

  /** Call it from the press. */
  constructor(private readonly ev: VoiceEvents) {
    takeOver(this);
    const page = document.documentElement.lang || "ar";
    const status = document.querySelector<HTMLElement>(".player")?.dataset.status ?? "";
    this.wasPlaying = status === "playing" || status === "loading";
    announce(() => {
      // Another sound or recording has the turn now: the surah does not come back over it.
      this.wasPlaying = false;
      this.cancel();
    });
    if (this.wasPlaying) player("pause");
    document.addEventListener("visibilitychange", this.hidden);
    window.addEventListener("pagehide", this.gone);
    if (page === "ar" && this.share()) return;
    if (hearsOnce()) {
      this.record(page);
      return;
    }
    freeMic();
    const free = micFree();
    if (!free) this.listen(page);
    else void free.then(() => (this.wants ? this.listen(page) : this.release()));
  }

  /** The surah was playing before it began to listen, and waits. */
  get holdsPlayer() {
    return this.open && this.wasPlaying;
  }

  /** The visitor has finished: what was heard counts. */
  stop() {
    if (!this.wants) return;
    this.stopped = true;
    if (this.clip && this.open) return this.clip.finish();
    this.settle("silent");
    this.end();
  }

  /** Nobody wants the answer any more. */
  cancel() {
    if (this.wants) {
      this.wants = false;
      this.ev.done(null);
    }
    this.end();
  }

  private readonly gone = () => this.cancel();
  private readonly hidden = () => {
    if (document.hidden) this.cancel();
  };

  private share(): boolean {
    const sure: string[] = [];
    this.leave = hearWithRound(
      (more, interim) => {
        sure.push(...more);
        const text = [...sure, ...interim].join(" ");
        if (this.wants && text) this.hear([text], false);
      },
      () => {
        if (this.wants) this.settle("unavailable");
        this.release();
      },
    );
    if (!this.leave) return false;
    // Whoever is told is not ready yet: this runs inside the press.
    queueMicrotask(() => this.wants && this.ready());
    return true;
  }

  private record(page: string) {
    this.clip = new VoiceClip({
      listening: () => this.wants && this.ev.listening(),
      recorded: (wav) => {
        this.release();
        if (!this.wants) return;
        if (!wav) return this.settle("silent");
        this.ev.thinking();
        clipText(wav, page).then(
          (text) => {
            if (!this.wants) return;
            if (text) this.guesses = [text];
            this.settle("silent");
          },
          () => this.wants && this.settle("unavailable"),
        );
      },
      failed: (problem) => {
        if (this.wants) this.settle(problem);
        this.release();
      },
    });
  }

  private listen(page: string) {
    const rec = new (srClass()!)();
    this.rec = rec;
    rec.lang = SPOKEN[page] ?? page;
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 5;
    holdMic(this.over);
    let problem = "";
    rec.onstart = () => this.wants && this.ready();
    rec.onresult = (e) => {
      if (!this.wants) return;
      const parts = Array.from(e.results);
      const last = parts.at(-1);
      if (!last) return;
      const guesses =
        parts.length === 1
          ? Array.from({ length: last.length }, (_, k) => last[k]?.transcript ?? "")
          : [parts.map((x) => x[0]?.transcript ?? "").join(" ")];
      if (guesses.some((g) => g.trim())) this.hear(guesses, last.isFinal);
    };
    rec.onerror = (e) => (problem = e.error);
    rec.onend = () => {
      if (this.wants) this.settle(PROBLEMS[problem] ?? "silent");
      this.release();
    };
    try {
      rec.start();
    } catch {
      this.settle("unavailable");
      this.release();
    }
  }

  private ready() {
    this.ev.listening();
    this.wait(SILENT_MS);
  }

  private hear(guesses: string[], final: boolean) {
    // Safari's last text of a phrase may hold its last words only: the one before it counts too.
    this.guesses = [...new Set([...guesses, ...this.guesses.slice(0, 1)])].filter((g) => g.trim());
    if (final) return this.finish();
    this.ev.heard(guesses, false);
    this.wait(PHRASE_MS);
  }

  private wait(ms: number) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.finish(), ms);
  }

  /** The phrase is over, or nothing was said. */
  private finish() {
    if (!this.wants) return;
    this.settle("silent");
    this.end();
  }

  /** Gives the answer; `problem` counts only when nothing was heard. */
  private settle(problem: VoiceProblem) {
    this.wants = false;
    clearTimeout(this.timer);
    const heard = this.guesses.length > 0;
    if (heard) this.ev.heard(this.guesses, true);
    this.ev.done(heard || this.stopped ? null : problem);
  }

  /** Lets go of the microphone. */
  private end() {
    clearTimeout(this.timer);
    if (!this.open) return;
    this.clip?.cancel();
    if (!this.rec) return this.release();
    try {
      this.rec.stop();
    } catch {
      // Already ended.
    }
    this.timer = setTimeout(() => {
      try {
        this.rec?.abort();
      } catch {
        // Already ended.
      }
      this.release();
    }, LET_GO_MS);
  }

  private release() {
    if (!this.open) return;
    this.open = false;
    clearTimeout(this.timer);
    document.removeEventListener("visibilitychange", this.hidden);
    window.removeEventListener("pagehide", this.gone);
    this.leave?.();
    this.leave = null;
    if (current === this) current = null;
    announce(null);
    this.released();
    if (this.wasPlaying) player("play");
  }
}
