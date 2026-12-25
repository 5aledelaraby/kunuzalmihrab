/**
 * What the two ways of listening have in common: the AI (live.ts) and the browser's own speech
 * recognition (speech.ts; phone.ts on iPhone). A session (session.ts) holds the reader's place and
 * can change from one to the other without losing it.
 */
import type { Heard } from "./follow";

export type Engine = "ai" | "browser";

/** Why listening cannot go on this way. */
export type FailCode =
  /** The reader (or the browser) refused the microphone. */
  | "denied"
  /** There is no microphone. */
  | "nomic"
  /** The microphone is open but no sound arrives from it. */
  | "deaf"
  /** Speech recognition is not offered here. */
  | "unavailable"
  /** The free daily allowance of the AI has been used up. */
  | "quota"
  /** The service keeps failing. */
  | "busy"
  | "network"
  | "start";

export class ListenError extends Error {
  constructor(public code: FailCode) {
    super(code);
  }
}

/**
 * Something in the way for now; the listener is trying to come back by itself. «quiet»: nothing has
 * been heard for a while, and only the reader knows whether they are reciting.
 */
export type Trouble = "reconnecting" | "interrupted" | "offline" | "quiet" | null;

export interface ListenerEvents {
  /** Seconds listened to so far in the session. */
  now(): number;
  /** Listened for `seconds` more. */
  passed(seconds: number): void;
  /** Words heard for good. */
  heard(words: Heard[]): void;
  /** Words still being spoken. */
  interim(words: string[]): void;
  /** A stretch (seconds of the session) that could not be checked. */
  lost(t0: number, t1: number): void;
  /** The microphone's level (0..1). */
  level(v: number): void;
  /** How many parts are waiting for their text. */
  waiting(n: number): void;
  trouble(t: Trouble): void;
  /** It has stopped and will not start again by itself. */
  failed(code: FailCode): void;
}

export interface Listener {
  readonly engine: Engine;
  /** Starts hearing. Call it from the tap when there is one (iPhone wants that). */
  open(): Promise<void>;
  /** Stops hearing; what was already said is still being worked out. */
  close(): void;
  /** Waits (at most `ms`) for what was already said. */
  settled(ms: number): Promise<void>;
  /** Stops everything at once and reports nothing more. */
  destroy(): void;
  /** The reader is reciting and not heard: listens afresh. Call it from the press. */
  renew?(): void;
}

/** iPhone and iPad, whatever the browser's name: they all run on Safari's engine. */
export const appleTouch = () =>
  typeof navigator !== "undefined" &&
  (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
