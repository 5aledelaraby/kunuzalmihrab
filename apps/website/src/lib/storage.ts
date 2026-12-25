/**
 * Typed, versioned localStorage for one person's conveniences (bookmarks, history,
 * favourites, player resume). Never required for the site to work; failures are
 * reported to the console instead of breaking the page. Synced storage arrives with
 * accounts (docs/backlog.md).
 */
const PREFIX = "kunuz:v1:";

export const KEYS = {
  bookmarks: "bookmarks",
  gameComplete: "game-complete",
  gameSurah: "game-surah",
  gameCount: "game-count",
  tajweedQuiz: "tajweed-quiz",
  hifz: "hifz",
  history: "history",
  khatma: "khatma",
  siteSize: "site-size",
  lastRead: "last-read",
  favReciters: "fav-reciters",
  recent: "recent-audio",
  player: "player",
  recitation: "recitation",
  reader: "reader",
  // v2 (2026-12-12): «auto» became the default (light site, reading mode on Quran pages).
  theme: "theme2",
  searches: "searches",
  // Sign-in with Quran ID: who is signed in here, and the state of the sync with Quran.com.
  qid: "qid",
  qidSync: "qid-sync",
  qidPrefs: "qid-prefs",
  // Prayer times: the place (approximate or precise) and the calculation choices.
  prayer: "prayer",
  // The reminder before Fajr is on in this browser.
  fajr: "fajr-reminder",
  // The 99 names: which of them the visitor has marked as learned.
  asmaa: "asmaa",
  // The compass: the visitor already let the browser share the heading.
  compass: "compass",
  // The books: where each one was left, the reader's own bookmarks, and how the text looks.
  books: "books",
  bookMarks: "book-marks",
  bookReader: "book-reader",
  // The first-visit tours: which were shown, and how many were skipped.
  tour: "tour",
} as const;
type Key = (typeof KEYS)[keyof typeof KEYS];

export function read<T>(key: Key, fallback: T): T {
  try {
    const raw = globalThis.localStorage?.getItem(PREFIX + key);
    return raw === null || raw === undefined ? fallback : (JSON.parse(raw) as T);
  } catch (err) {
    console.warn(`[kunuz-al-mihrab] could not read ${key} from storage`, err);
    return fallback;
  }
}

export function write(key: Key, value: unknown): void {
  try {
    globalThis.localStorage?.setItem(PREFIX + key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent("kunuz:storage", { detail: { key } }));
  } catch (err) {
    console.warn(`[kunuz-al-mihrab] could not save ${key} to storage`, err);
  }
}

export interface Bookmark {
  key: string;
  at: number;
}
export interface HistoryEntry {
  surah: number;
  key: string;
  url: string;
  at: number;
}
export interface RecentAudio {
  recitationId: number;
  reciterId: number;
  surah: number;
  at: number;
}

/** Where a book was left: newest first, one entry for each book. */
export interface BookPlace {
  slug: string;
  title: string;
  /** Page and block, from 0. */
  part: number;
  block: number;
  /** How far into the book, 0 to 1. */
  at01: number;
  chapter?: string;
  at: number;
}
export interface BookMark {
  slug: string;
  title: string;
  part: number;
  block: number;
  /** The paragraph's first words, as they stand in the book. */
  words: string;
  chapter?: string;
  at: number;
}

/** Add or move an entry to the front of a capped list, de-duplicated by `same`. */
export function pushCapped<T>(key: Key, item: T, same: (a: T, b: T) => boolean, cap: number): T[] {
  const list = [item, ...read<T[]>(key, []).filter((x) => !same(x, item))].slice(0, cap);
  write(key, list);
  return list;
}
