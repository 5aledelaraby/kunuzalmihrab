/**
 * The browser's own speech recognition (Web Speech API), for everything that listens with it: the live
 * recitation (scripts/hifz/speech.ts, phone.ts) and the search by voice (scripts/voice-search.ts).
 */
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

/** iPhone and iPad, whatever the browser's name: they all run on Safari's engine. */
export const appleTouch = () =>
  typeof navigator !== "undefined" &&
  (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));

/*
 * From iOS 27.0 (still in 27.3) only the first round of recognition in a tab hears, unless a short
 * phrase is spoken just before the next one (hifz/phone.ts has the whole story).
 */
/** The round starts this long after the cue has been spoken; the cue itself is waited for at most this long. */
const CUE_GAP_MS = 400;
const CUE_MAX_MS = 6_000;
const USED_KEY = "kunuz-ear";
let used = false;
/** Kept while it is spoken: Safari forgets an utterance nobody holds, and its end never comes. */
let saying: SpeechSynthesisUtterance | null = null;

/** The tab has had a round. */
export function markRound() {
  used = true;
  try {
    sessionStorage.setItem(USED_KEY, "1");
  } catch {
    // Only remembered until the page is loaded again.
  }
}

/** iPhone and iPad from iOS 27; a browser that doesn't say its version there (Chrome) counts as one. */
export function hearsOnce(): boolean {
  const v = /Version\/(\d+)/.exec(navigator.userAgent);
  return appleTouch() && !(v && Number(v[1]) < 27);
}

/** Whether this tab has already had a round: then a new one needs the cue. */
export function needsCue(): boolean {
  if (!hearsOnce()) return false;
  try {
    return used || !!sessionStorage.getItem(USED_KEY);
  } catch {
    return used;
  }
}

/** Speaks the cue; false when the browser wants a press first. */
export function speakCue(text: string, lang: string): Promise<boolean> {
  const synth = window.speechSynthesis as SpeechSynthesis | undefined;
  if (!synth || typeof SpeechSynthesisUtterance === "undefined" || !text) return Promise.resolve(true);
  return new Promise((r) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    const done = (ok: boolean) => {
      clearTimeout(timer);
      if (saying === u) saying = null;
      r(ok);
    };
    const timer = setTimeout(() => done(true), CUE_MAX_MS);
    u.onend = () => setTimeout(() => done(true), CUE_GAP_MS);
    u.onerror = (e) => done(e.error !== "not-allowed");
    saying = u;
    if (synth.speaking || synth.pending) synth.cancel();
    synth.speak(u);
  });
}

/** Nobody waits for the cue any more. */
export function hushCue() {
  if (saying) window.speechSynthesis?.cancel();
}
