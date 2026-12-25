/**
 * «Back to the top», on long pages (the button is in layouts/Base.astro, its look in styles/polish.css).
 * It comes while a person scrolls, far down a page, and leaves a moment after they stop, so nothing lies over
 * the text while it is read. It stands above the bars at the bottom of the screen, and where it would lie on
 * something that can be pressed (an ayah's own buttons) it moves up, or does not come at all.
 */
const FAR = 2; // screens
const STAYS = 2500; // ms after the page stops
const GAP = 12; // px above the bars
const BARS = ".tabbar, .player, .ib, .follow-pill, .mushaf-bar, .hz-live-bar, .bk-actions";
const PRESSABLE = "a, button, summary, input, select, textarea, label, [role=button], [role=slider]";
const KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "End", " "]);

const find = () => document.querySelector<HTMLButtonElement>("[data-to-top]");
let hand = 0; // the last time a finger, a wheel or a key moved the page
let moved = 0; // the last time the page moved because of it
let settle = 0;
let leave = 0;

function hide() {
  clearTimeout(settle);
  clearTimeout(leave);
  const button = find();
  if (button) button.dataset.toTop = "";
}

/** The height of what is fixed to the bottom of the screen. */
function floor(): number {
  let top = innerHeight;
  for (const bar of document.querySelectorAll<HTMLElement>(BARS)) {
    const r = bar.getBoundingClientRect();
    if (r.height && r.top > innerHeight / 2) top = Math.min(top, r.top);
  }
  return innerHeight - top + GAP;
}

/**
 * Would the button lie on something small that can be pressed? Looked up at sixteen points, closer together than any
 * control is wide. A row that fills the screen (a surah, a reciter) does not count: most of it stays free.
 */
function covers(button: HTMLElement): boolean {
  const { left, top, width, height } = button.getBoundingClientRect();
  const wide = innerWidth * 0.6;
  const under = new Set<Element>();
  for (let i = 0; i < 16; i++) {
    const x = left + (width * (i % 4)) / 3;
    const y = top + (height * (i >> 2)) / 3;
    for (const el of document.elementsFromPoint(x, y)) under.add(el);
  }
  return [...under].some((el) => {
    const control = button.contains(el) ? null : el.closest(PRESSABLE);
    return !!control && control.getBoundingClientRect().width < wide;
  });
}

/** The page has stopped: find a clear place, let the button be pressed, and leave after a moment. */
function stop() {
  const button = find();
  if (!button || button.dataset.toTop !== "moving") return;
  const base = floor();
  for (let up = 0; ; up += 1) {
    if (up === 5) return hide();
    button.style.insetBlockEnd = `${base + up * (button.offsetHeight * 0.75)}px`;
    if (!covers(button)) break;
  }
  button.dataset.toTop = "ready";
  const done = () => {
    if (button.matches(":hover, :focus-visible")) leave = window.setTimeout(done, STAYS);
    else hide();
  };
  leave = window.setTimeout(done, STAYS);
}

addEventListener(
  "scroll",
  () => {
    const now = performance.now();
    // A page still gliding after the finger has left it goes on moving by hand; the player's own scrolling does not.
    if (now - hand > 500 && now - moved > 150) return;
    moved = now;
    const button = find();
    if (!button) return;
    if (scrollY < innerHeight * FAR) return hide();
    clearTimeout(settle);
    clearTimeout(leave);
    if (!button.dataset.toTop) button.style.insetBlockEnd = `${floor()}px`;
    button.dataset.toTop = "moving";
    settle = window.setTimeout(stop, 160);
  },
  { passive: true },
);
const byHand = () => (hand = performance.now());
for (const kind of ["wheel", "touchmove"]) addEventListener(kind, byHand, { passive: true });
// The scroll bar itself: a press there lands on the page's root.
addEventListener("pointerdown", (e) => {
  if (e.target === document.documentElement) hand = Infinity;
});
addEventListener("pointerup", () => {
  if (hand === Infinity) byHand();
});
addEventListener("keydown", (e) => {
  if (KEYS.has(e.key)) byHand();
});

document.addEventListener("click", (e) => {
  if (!(e.target as Element | null)?.closest("[data-to-top]")) return;
  hide();
  // The page no longer follows the ayah being recited (scripts/follow-along.ts).
  dispatchEvent(new Event("kunuz:left-ayah"));
  // Straight to the first screens, then the last of the way in one glide: a long surah would take seconds.
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!calm) scrollTo({ top: Math.min(scrollY, innerHeight), behavior: "instant" });
  scrollTo({ top: 0, behavior: calm ? "instant" : "smooth" });
  // Safari can end a glide early when a bar on the page folds on the way.
  const from = hand;
  setTimeout(() => {
    if (hand === from) scrollTo({ top: 0, behavior: "instant" });
  }, 900);
  // From the keyboard, the next Tab starts from the top as well.
  if (e.detail === 0) document.getElementById("content")?.focus({ preventScroll: true });
});
document.addEventListener("astro:after-swap", hide);
