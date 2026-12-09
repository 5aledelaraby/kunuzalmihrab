/**
 * Framework-independent audio player state machine.
 * The UI owns the <audio> element and dispatches actions; this reducer decides what
 * should play next, how to recover from errors and when the sleep timer fires.
 */
export interface Track {
  /** Stable id, e.g. "mp3quran:123:2". */
  id: string;
  title: string;
  subtitle: string;
  surah: number;
  reciterId: number;
  recitationId: number;
  /** Primary URL first, then fallbacks (other servers / mirrors). */
  urls: string[];
}

export type RepeatMode = "off" | "one" | "all";
export type PlayerStatus = "idle" | "loading" | "playing" | "paused" | "retrying" | "error";

export interface PlayerState {
  queue: Track[];
  /** Play order as indexes into `queue` (identity unless shuffled). */
  order: number[];
  /** Position within `order`. */
  position: number;
  repeat: RepeatMode;
  shuffle: boolean;
  speed: number;
  status: PlayerStatus;
  /** Which entry of the current track's `urls` is in use. */
  sourceIndex: number;
  /** Consecutive failed attempts on the current source. */
  attempts: number;
  /** Epoch ms at which playback pauses, or null. */
  sleepAt: number | null;
  /** Resume point (seconds) applied when the current track loads. */
  resumeAt: number;
  error: string | null;
}

export const SPEEDS = [0.75, 1, 1.25, 1.5] as const;
export const MAX_ATTEMPTS_PER_SOURCE = 3;

export type PlayerAction =
  | {
      type: "load";
      tracks: Track[];
      startIndex?: number;
      resumeAt?: number;
      autoplay?: boolean;
      seed?: number;
    }
  | { type: "play" }
  | { type: "pause" }
  | { type: "playing" }
  | { type: "next" }
  | { type: "prev" }
  | { type: "jump"; queueIndex: number }
  | { type: "ended" }
  | { type: "setRepeat"; mode: RepeatMode }
  | { type: "toggleShuffle"; seed?: number }
  | { type: "setSpeed"; speed: number }
  | { type: "setSleep"; minutes: number | null; now: number }
  | { type: "tick"; now: number }
  | { type: "mediaError"; reason: "network" | "decode" | "not_found" | "unknown"; online: boolean }
  | { type: "retryNow" }
  | { type: "online" }
  | { type: "stop" };

export const initialPlayerState: PlayerState = {
  queue: [],
  order: [],
  position: 0,
  repeat: "off",
  shuffle: false,
  speed: 1,
  status: "idle",
  sourceIndex: 0,
  attempts: 0,
  sleepAt: null,
  resumeAt: 0,
  error: null,
};

/** Deterministic PRNG so shuffle is reproducible in tests. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher–Yates over all indexes, keeping `first` at the front so the current track continues. */
export function shuffledOrder(length: number, first: number, seed: number): number[] {
  const rest = Array.from({ length }, (_, i) => i).filter((i) => i !== first);
  const rand = mulberry32(seed);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [rest[i], rest[j]] = [rest[j] as number, rest[i] as number];
  }
  return length === 0 ? [] : [first, ...rest];
}

const identity = (n: number) => Array.from({ length: n }, (_, i) => i);

export function currentTrack(s: PlayerState): Track | null {
  const qi = s.order[s.position];
  return qi === undefined ? null : (s.queue[qi] ?? null);
}

export function currentUrl(s: PlayerState): string | null {
  return currentTrack(s)?.urls[s.sourceIndex] ?? null;
}

/** Exponential backoff for retries: 1s, 2s, 4s … capped at 15s. */
export function retryDelayMs(attempt: number): number {
  return Math.min(15_000, 1000 * 2 ** Math.max(0, attempt - 1));
}

function moveTo(s: PlayerState, position: number, autoplay: boolean): PlayerState {
  return {
    ...s,
    position,
    sourceIndex: 0,
    attempts: 0,
    resumeAt: 0,
    error: null,
    status: autoplay ? "loading" : "paused",
  };
}

export function playerReducer(s: PlayerState, a: PlayerAction): PlayerState {
  switch (a.type) {
    case "load": {
      if (a.tracks.length === 0) return { ...initialPlayerState, speed: s.speed, repeat: s.repeat };
      const start = Math.min(Math.max(0, a.startIndex ?? 0), a.tracks.length - 1);
      const order = s.shuffle
        ? shuffledOrder(a.tracks.length, start, a.seed ?? Date.now())
        : identity(a.tracks.length);
      return {
        ...s,
        queue: a.tracks,
        order,
        position: order.indexOf(start),
        sourceIndex: 0,
        attempts: 0,
        resumeAt: a.resumeAt ?? 0,
        error: null,
        status: a.autoplay === false ? "paused" : "loading",
      };
    }
    case "play":
      if (!currentTrack(s)) return s;
      return {
        ...s,
        status: s.status === "error" ? "loading" : s.status === "playing" ? "playing" : "loading",
        error: null,
        attempts: s.status === "error" ? 0 : s.attempts,
      };
    case "playing":
      return currentTrack(s) ? { ...s, status: "playing", attempts: 0, error: null, resumeAt: 0 } : s;
    case "pause":
      return currentTrack(s) ? { ...s, status: "paused" } : s;
    case "stop":
      return { ...s, status: currentTrack(s) ? "paused" : "idle", sleepAt: null };
    case "next": {
      if (s.order.length === 0) return s;
      const nextPos = s.position + 1;
      if (nextPos < s.order.length) return moveTo(s, nextPos, true);
      return s.repeat === "all" ? moveTo(s, 0, true) : s;
    }
    case "prev": {
      if (s.order.length === 0) return s;
      if (s.position > 0) return moveTo(s, s.position - 1, true);
      return s.repeat === "all" ? moveTo(s, s.order.length - 1, true) : moveTo(s, 0, true);
    }
    case "jump": {
      const pos = s.order.indexOf(a.queueIndex);
      return pos === -1 ? s : moveTo(s, pos, true);
    }
    case "ended": {
      if (s.repeat === "one") return { ...s, status: "loading", resumeAt: 0, attempts: 0 };
      const nextPos = s.position + 1;
      if (nextPos < s.order.length) return moveTo(s, nextPos, true);
      if (s.repeat === "all" && s.order.length > 0) return moveTo(s, 0, true);
      return { ...s, status: "paused", resumeAt: 0 };
    }
    case "setRepeat":
      return { ...s, repeat: a.mode };
    case "toggleShuffle": {
      const shuffle = !s.shuffle;
      const qi = s.order[s.position] ?? 0;
      const order = shuffle
        ? shuffledOrder(s.queue.length, qi, a.seed ?? Date.now())
        : identity(s.queue.length);
      return { ...s, shuffle, order, position: Math.max(0, order.indexOf(qi)) };
    }
    case "setSpeed":
      return (SPEEDS as readonly number[]).includes(a.speed) ? { ...s, speed: a.speed } : s;
    case "setSleep":
      return { ...s, sleepAt: a.minutes && a.minutes > 0 ? a.now + a.minutes * 60_000 : null };
    case "tick":
      if (s.sleepAt !== null && a.now >= s.sleepAt) {
        return { ...s, sleepAt: null, status: currentTrack(s) ? "paused" : s.status };
      }
      return s;
    case "mediaError": {
      const track = currentTrack(s);
      if (!track) return s;
      if (!a.online) return { ...s, status: "retrying", error: "offline" };
      // A missing file will not appear on retry: move to the next source straight away.
      const attempts = s.attempts + 1;
      if (a.reason !== "not_found" && attempts < MAX_ATTEMPTS_PER_SOURCE)
        return { ...s, status: "retrying", attempts, error: a.reason };
      if (s.sourceIndex + 1 < track.urls.length)
        return { ...s, sourceIndex: s.sourceIndex + 1, attempts: 0, status: "loading", error: null };
      return { ...s, status: "error", error: a.reason };
    }
    case "retryNow":
      return s.status === "retrying" || s.status === "error" ? { ...s, status: "loading" } : s;
    case "online":
      return s.status === "retrying" && s.error === "offline"
        ? { ...s, status: "loading", error: null, attempts: 0 }
        : s;
  }
}
