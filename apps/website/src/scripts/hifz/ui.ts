/** What the memorization page's parts share (built in scripts/hifz.ts, used by the hifz/*-ui.ts modules). */
import type { Awake, Turn } from "./sound";
import type { Progress, Range } from "./store";

export interface Data {
  locale: string;
  t: Record<string, string>;
  surahs: { n: number; name: string; count: number }[];
  juz: { n: number; s: [number, number]; e: [number, number] }[];
  pages: [number, number, number, number][];
}

/** One mistaken word, for the result and the mistakes' history. */
export interface Problem {
  /** Word position in the ayah (from 1). */
  w: number;
  t: "wrong" | "missing" | "peek";
  /** What was heard instead. */
  h?: string;
  /** The word as written. */
  word: string;
  /** A clip of the reader's voice there. */
  clip?: Blob;
  /** Put right by the reader during the session (strict mode). */
  fixed?: boolean;
}

export interface SessionItem {
  key: string;
  ok: boolean;
  problems: Problem[];
  /** A self-rating (0 again … 3 easy), used for the reviews instead of ok. */
  q?: 0 | 1 | 2 | 3;
  /** What went wrong, in words (the exercises). */
  note?: string;
}

/** Pauses the site's own player (it keeps playing across pages), so two sounds never overlap. */
export const quietSite = () =>
  window.dispatchEvent(new CustomEvent("kunuz:control", { detail: { action: "pause" } }));

/**
 * An Arabic count with its noun in the right form: one, two, three to ten, eleven and more
 * (e.g. «آية واحدة», «آيتان», «٣ آيات», «١٢ آية»).
 */
export function arCount(n: number, num: (x: number) => string, forms: [string, string, string, string]) {
  if (n === 1) return forms[0];
  if (n === 2) return forms[1];
  return `${num(n)} ${n >= 3 && n <= 10 ? forms[2] : forms[3]}`;
}

/** Sessions the reader marked themselves (no listening): left out of the accuracy figures. */
export const selfRated = (m: string) => m === "self" || m === "reveal";

export interface SessionData {
  /** live, reveal, voice, type, external (self: the former reveal-it-yourself cards). */
  mode: string;
  items: SessionItem[];
  secs?: number;
  audio?: Blob | null;
  peeks?: number;
  words?: number;
  okWords?: number;
  note?: string;
  /** Grade each ayah for the reviews (default true). */
  grade?: boolean;
  /** Recited to its last word, so the next surah may follow; `after`: what was said of it already. */
  through?: { after: string[] };
}

/** The ways of reciting in «سمّع»; each has its own panel. */
export type Mode = "live" | "reveal" | "voice" | "type" | "quiz";

/**
 * A way of reciting. Its panel holds one passage until it is finished or another passage takes its
 * place, so the reader can go to another button, tab or way of reciting and come back to it as it was.
 */
export interface Panel {
  /** Opens it on these ayahs, from the beginning. */
  open(keys: string[]): Promise<void>;
  /** It holds an unfinished passage. */
  readonly holds: boolean;
  /** Shows it again, as it was left. */
  show(): void;
  /** Hides it. Its sound and microphone stop; nothing is lost. */
  leave(): void;
  /** The start button pressed again on the same passage. */
  go(): void;
  /** Closes it for good, and gives what was recited so far (null when nothing was). */
  take(): SessionData | null;
}

export interface Saved {
  id: string;
  /** Badges earned by this session. */
  badges: string[];
}

export interface Ctx {
  ar: boolean;
  locale: string;
  T: Record<string, string>;
  D: Data;
  P: Progress;
  $<E extends Element = HTMLElement>(sel: string): E;
  el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K];
  num(n: number): string;
  /** «٣ آيات»; after «من», «آيتين». */
  ayahsAr(n: number, after?: boolean): string;
  ayahsTxt(n: number): string;
  secs(s: number): string;
  /** m:ss */
  clock(s: number): string;
  inDays(n: number): string;
  dateText(ms: number, withTime?: boolean): string;
  surahName(s: number): string;
  countOf(s: number): number;
  split(key: string): [number, number];
  label(keys: string[]): string;
  keysBetween(s1: number, a1: number, s2: number, a2: number): string[];
  keysOfPage(p: number): string[];
  pageOfKey(key: string): number;
  /** An ayah's words as shown (each with any waqf sign after it). */
  wordsOf(key: string): Promise<string[]>;
  say(text: string): void;
  chip(group: string): string;
  setChip(group: string, v: string): void;
  onChip(group: string, fn: () => void): void;
  showTab(name: string): void;
  setOverride(o: { keys: string[]; label: string } | null): void;
  currentKeys(): string[];
  applyRange(r: Range): void;
  /** Starts reciting these ayahs in the chosen (or given) way. */
  startTest(keys: string[], mode?: string): void;
  playWord(key: string, pos: number): Promise<boolean>;
  /** One sound at a time (sound.ts). */
  turn: Turn;
  awake: Awake;
  /**
   * A button that plays something: pressed again it stops it, and it shows which of the two it does.
   * `play` starts the sound and resolves false when it cannot.
   */
  player(b: HTMLButtonElement, play: () => Promise<boolean>): void;
  playBlob(blob: Blob): Promise<boolean>;
  playAyah(key: string): Promise<boolean>;
  /** How long the reciter takes for an ayah (seconds; 0 when not known). */
  ayahSeconds(key: string): Promise<number>;
  /** Plays a kept clip of a mistake; false when it is gone. */
  playKeptClip(sessionId: string, n: number): Promise<boolean>;
  renderStats(): void;
  saveSession(d: SessionData): Promise<Saved>;
  /** Saves a finished recitation and shows its result. */
  finished(d: SessionData): Promise<void>;
  showResult(d: SessionData, saved: Saved | null): void;
  /** The start button and the ways of reciting follow the panels' state. */
  sync(): void;
  modeName(m: string): string;
  /** Re-reads the store and redraws whatever shows it. */
  refreshAll(): void;
  canVoice: boolean;
  canLive: boolean;
  /** Aborted when the reader leaves the page: listeners on the document end with it. */
  bye: AbortSignal;
}

/** Makes an element (text set safely). */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls = "",
  text = "",
): HTMLElementTagNameMap[K] {
  const x = document.createElement(tag);
  if (cls) x.className = cls;
  if (text) x.textContent = text;
  return x;
}

/** A button. */
export function button(text: string, cls = "btn", onClick?: () => void): HTMLButtonElement {
  const b = el("button", cls, text);
  b.type = "button";
  if (onClick) b.onclick = onClick;
  return b;
}
