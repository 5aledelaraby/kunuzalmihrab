/**
 * The bubbles of a tour: one control at a time stays bright with a few words beside it. A press anywhere goes
 * to the next, «skip» and Escape end it, the arrow keys go both ways. The page can still be scrolled under it.
 */
import { keepTabInside } from "../lib/focus";
import { uiNumber } from "../lib/ui-text";
import type { TourStep } from "./tour";

interface Words {
  next: string;
  done: string;
  skip: string;
}
interface Told {
  shown: (step: TourStep) => void;
  ended: (skipped: boolean) => void;
}

/** Room that the site's header and the bars at the foot of a phone may take. */
const TOP = 90;
const FOOT = 190;
const GAP = 14;
const EDGE = 12;

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function target(step: TourStep | undefined): HTMLElement | null {
  if (!step) return null;
  return (
    [...document.querySelectorAll<HTMLElement>(step.on)].find((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
    }) ?? null
  );
}

function stays(el: Element | null): boolean {
  for (let at = el; at && at !== document.body; at = at.parentElement)
    if (getComputedStyle(at).position === "fixed") return true;
  return false;
}

export function startTour(all: TourStep[], words: Words, told: Told): (() => void) | null {
  const steps = all.filter(target);
  if (steps.length === 0) return null;

  const root = document.createElement("div");
  root.className = "tour";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-labelledby", "tour-say");
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, name: string, inside: Element) => {
    const el = document.createElement(tag);
    el.className = name;
    inside.append(el);
    return el;
  };
  const ring = make("div", "tour-ring", root);
  const bubble = make("div", "tour-bubble", root);
  const say = make("p", "tour-say", bubble);
  say.id = "tour-say";
  say.setAttribute("aria-live", "polite");
  const row = make("div", "tour-row", bubble);
  const count = make("span", "tour-at", row);
  const skip = make("button", "tour-skip", row);
  const next = make("button", "tour-next", row);
  for (const b of [skip, next]) b.type = "button";
  skip.textContent = words.skip;

  const before = { focus: document.activeElement, y: scrollY };
  let at = 0;
  let el: HTMLElement | null = null;
  let frame = 0;
  let still = 0;
  let lastY = scrollY;
  let over = false;

  /** Follows the control: pages shift while they load, and the visitor may scroll. */
  function place() {
    frame = requestAnimationFrame(place);
    let r = el?.getBoundingClientRect();
    if (!r?.width) {
      // The page has put another in its place (the reader's bar, when it sticks to the top).
      el = target(steps[at]);
      r = el?.getBoundingClientRect();
      if (!r) return;
    }
    const wide = document.documentElement.clientWidth;
    const high = innerHeight;
    // Something above it finished loading and pushed it out of the screen: it is brought back.
    const lost = scrollY === lastY && !stays(el) && (r.bottom < 0 || r.top > high);
    lastY = scrollY;
    still = lost ? still + 1 : 0;
    if (still === 20 && el) bring(el);
    // Of a control as tall as the screen only the first part is framed, so that the bubble has room.
    const top = r.top - 6;
    const left = Math.max(r.left - 6, 4);
    const width = Math.min(r.right + 6, wide - 4) - left;
    const height = Math.min(r.height + 12, high * 0.45, Math.max(high - 4 - top, 0));
    Object.assign(ring.style, {
      transform: `translate(${left}px, ${top}px)`,
      width: `${width}px`,
      height: `${height}px`,
    });
    const own = bubble.getBoundingClientRect();
    const under = top + height + GAP;
    const above = under + own.height > high - EDGE && top - GAP - own.height > EDGE;
    const y = Math.min(Math.max(above ? top - GAP - own.height : under, EDGE), high - own.height - EDGE);
    const x = Math.min(Math.max(left + width / 2 - own.width / 2, EDGE), wide - own.width - EDGE);
    bubble.style.transform = `translate(${x}px, ${y}px)`;
    bubble.classList.toggle("is-above", above);
    bubble.style.setProperty("--at", `${Math.min(Math.max(left + width / 2 - x, 24), own.width - 24)}px`);
  }

  function bring(to: HTMLElement) {
    if (stays(to)) return;
    const r = to.getBoundingClientRect();
    if (r.top > TOP && Math.min(r.bottom, r.top + innerHeight * 0.45) < innerHeight - FOOT) return;
    const y =
      scrollY + r.top - Math.max(TOP + 20, (innerHeight - FOOT - Math.min(r.height, innerHeight * 0.45)) / 2);
    // A long way is not glided over: the eye would have to wait for the bubble.
    const far = Math.abs(y - scrollY) > innerHeight * 1.5;
    scrollTo({ top: Math.max(y, 0), behavior: far || calm() ? "instant" : "smooth" });
  }

  function go(to: number) {
    const way = to < at ? -1 : 1;
    let step = steps[to];
    // A control may have gone since the tour began.
    while (step && !target(step)) step = steps[(to += way)];
    if (to < 0) return;
    if (!step) return end(false);
    at = to;
    el = target(step)!;
    bring(el);
    say.textContent = step.say;
    const last = at === steps.length - 1;
    count.textContent = steps.length > 1 ? `${uiNumber(at + 1)} / ${uiNumber(steps.length)}` : "";
    next.textContent = last ? words.done : words.next;
    skip.hidden = last;
    if (last && document.activeElement === skip) next.focus({ preventScroll: true });
    told.shown(step);
  }

  function end(skipped: boolean, leaving = false) {
    if (over) return;
    over = true;
    cancelAnimationFrame(frame);
    document.removeEventListener("keydown", keys, true);
    document.documentElement.classList.remove("is-touring");
    root.remove();
    if (!leaving) {
      if (before.focus instanceof HTMLElement && before.focus.isConnected)
        before.focus.focus({ preventScroll: true });
      if (Math.abs(scrollY - before.y) > 40)
        scrollTo({ top: before.y, behavior: calm() ? "instant" : "smooth" });
    }
    told.ended(skipped);
  }

  function keys(e: KeyboardEvent) {
    // The page's own shortcuts (the player's, the memorization page's) wait.
    e.stopPropagation();
    if (e.key === "Tab") return keepTabInside(root, e);
    const forward = document.documentElement.dir === "rtl" ? "ArrowLeft" : "ArrowRight";
    if (e.key === "Escape") end(true);
    else if (e.key === forward || e.key === "ArrowDown") go(at + 1);
    else if (e.key.startsWith("Arrow")) go(at - 1);
    else return;
    e.preventDefault();
  }

  root.addEventListener("click", (e) => {
    e.stopPropagation();
    if ((e.target as Element).closest(".tour-skip")) end(true);
    else go(at + 1);
  });
  document.addEventListener("keydown", keys, true);
  document.documentElement.classList.add("is-touring");
  document.body.append(root);
  go(0);
  place();
  next.focus({ preventScroll: true });
  return () => end(false, true);
}
