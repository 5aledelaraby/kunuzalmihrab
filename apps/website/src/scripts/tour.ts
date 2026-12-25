/**
 * When a page's tour is shown (components/Tour.astro holds its words): by itself on the first visit to the
 * section, a moment after the page has loaded; and at any time from «show me around this page» in the
 * settings. The part that draws the bubbles is fetched only then.
 */
import { KEYS, read, write } from "../lib/storage";

export interface TourStep {
  on: string;
  say: string;
  /** Said once on the whole site, under this name. */
  once?: string;
}
interface PageTour {
  id: string;
  after?: string;
  steps: TourStep[];
}
interface PageTours {
  next: string;
  done: string;
  skip: string;
  tours: PageTour[];
}
interface Seen {
  seen?: string[];
  skipped?: number;
  off?: boolean;
}

/** Someone who skips three tours has said what he thinks of them. */
const ENOUGH = 3;
const WAIT = 1200;
let page: PageTours | null = null;
let timer = 0;
let stop: (() => void) | null = null;

const state = () => read<Seen>(KEYS.tour, {});
/** Search engines read the page itself. */
const ROBOT = /bot|crawl|spider|lighthouse/i.test(navigator.userAgent);
const wasSeen = (name: string) => state().seen?.includes(name) ?? false;
function remember(names: string[]) {
  const now = state();
  write(KEYS.tour, { ...now, seen: [...new Set([...(now.seen ?? []), ...names])] });
}

/** Something else is open or under way: this is not the moment. */
const busy = () =>
  document.visibilityState !== "visible" ||
  document.querySelector("details.qc-panel[open], dialog[open], .player-sheet, .np-scrim") !== null ||
  (document.activeElement?.matches("input, textarea, select") ?? false);

async function show(tour: PageTour, asked: boolean) {
  const words = page;
  const steps = tour.steps.filter((s) => asked || !s.once || !wasSeen(s.once));
  if (!words || steps.length === 0) return;
  const { startTour } = await import("./tour-show");
  if (page !== words || stop || (!asked && busy())) return;
  stop = startTour(steps, words, {
    shown: (step) => remember(step.once ? [tour.id, step.once] : [tour.id]),
    ended: (skipped) => {
      stop = null;
      if (skipped && !asked) write(KEYS.tour, { ...state(), skipped: (state().skipped ?? 0) + 1 });
    },
  });
}

function wanted(tour: PageTour): boolean {
  const now = state();
  return !ROBOT && !now.off && (now.skipped ?? 0) < ENOUGH && !wasSeen(tour.id);
}

function later(tour: PageTour, wait: number, atTop: boolean) {
  clearTimeout(timer);
  timer = window.setTimeout(() => {
    // Whoever has already gone down the page is reading: the next visit will do.
    if (!atTop || scrollY < innerHeight / 2) void show(tour, false);
  }, wait);
}

function load() {
  clearTimeout(timer);
  stop?.();
  const words = document.querySelector("[data-tour]");
  page = words ? (JSON.parse(words.textContent || "null") as PageTours | null) : null;
  const tour = page?.tours.find((t) => !t.after);
  // A link to one place in a page (an ayah, a hadith) is followed to read that place.
  if (tour && wanted(tour) && !location.hash) later(tour, WAIT, true);
}

document.addEventListener("astro:page-load", load);
document.addEventListener("astro:before-swap", () => {
  clearTimeout(timer);
  stop?.();
  page = null;
});
document.addEventListener("click", (e) => {
  const el = e.target as Element | null;
  if (!el || !page) return;
  const again = el.closest("[data-tour-again]");
  if (again) {
    clearTimeout(timer);
    const open = again.closest<HTMLDetailsElement>("details.qc-panel");
    if (open) open.open = false;
    // What is on the screen now: a view that opened after a press has a tour of its own.
    const tour = page.tours.filter((t) => t.after && here(t)).at(-1) ?? page.tours.find((t) => !t.after);
    // The sheet closes first, with its step back in the history (scripts/panels.ts).
    if (tour) window.setTimeout(() => void show(tour, true), 350);
    return;
  }
  const tour = page.tours.find((t) => t.after && el.closest(t.after));
  if (tour && wanted(tour)) later(tour, 900, false);
});

const here = (t: PageTour) =>
  t.steps.some((s) => [...document.querySelectorAll(s.on)].some((el) => el.getClientRects().length > 0));
