/**
 * Easy closing for every panel that opens (the reading settings, memorization, translations…):
 *  - the phone's or browser's Back button closes the open panel instead of leaving the page;
 *  - each panel gets a ✕ button; tapping outside or pressing Escape closes it too;
 *  - a panel that is a dialog takes the keyboard focus while it is open (Tab stays inside it) and gives it
 *    back to the button that opened it.
 * Panels are <details class="qc-panel"> elements with a .qc-pop child.
 */
import { ui } from "../lib/ui-text";

const PANEL = "details.qc-panel";
let closingByCode = false;

const openPanels = () => [...document.querySelectorAll<HTMLDetailsElement>(`${PANEL}[open]`)];
const label = () => ui("common.close");
const FOCUSABLE =
  "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex='0']";
const dialogOf = (d: Element) => d.querySelector<HTMLElement>(":scope > .qc-pop[role=dialog]");
/** What had the focus when a dialog panel opened, to give it back when the panel closes. */
const openers = new WeakMap<Element, Element | null>();
let lastFocus: Element | null = null;
document.addEventListener("focusin", (e) => {
  if (!(e.target as Element).closest(`${PANEL}[open]`)) lastFocus = e.target as Element;
});

function moveFocus(d: HTMLDetailsElement) {
  const box = dialogOf(d);
  if (!box) return;
  if (d.open) {
    const now = document.activeElement;
    // This runs a moment after the panel opened: a quick hand may already be on one of its buttons.
    const inside = box.contains(now);
    openers.set(d, d.contains(now) && !inside ? now : lastFocus);
    box.tabIndex = -1;
    if (!inside) box.focus({ preventScroll: true });
    return;
  }
  const back = openers.get(d);
  openers.delete(d);
  // Only when the focus was in the panel: a tap elsewhere has already moved it where it belongs.
  const now = document.activeElement;
  if (back instanceof HTMLElement && back.isConnected && (!now || now === document.body || d.contains(now)))
    back.focus({ preventScroll: true });
}

function closeAll(except?: Element | null) {
  for (const d of openPanels())
    if (d !== except && !(except && (d.contains(except) || except.contains(d)))) d.open = false;
}

/** Give each panel a close button (once). */
function addCloseButtons() {
  document.querySelectorAll<HTMLElement>(`${PANEL} > .qc-pop`).forEach((pop) => {
    if (pop.querySelector(":scope > .sheet-close")) return;
    // Small menus (the header's «المزيد») close by a tap outside; they need no button.
    if (pop.closest<HTMLElement>(PANEL)?.hasAttribute("data-no-close")) return;
    // Panels inside another panel close with their parent.
    if (pop.parentElement?.parentElement?.closest(PANEL)) return;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "sheet-close";
    b.setAttribute("aria-label", label());
    b.title = label();
    b.textContent = "✕";
    b.addEventListener("click", () => {
      const d = pop.closest<HTMLDetailsElement>(PANEL);
      if (d) d.open = false;
    });
    pop.prepend(b);
  });
}

// One history entry per open panel, so Back closes it.
document.addEventListener(
  "toggle",
  (e) => {
    const d = e.target as HTMLElement;
    if (!d.matches?.(PANEL) || d.parentElement?.closest(PANEL)) return;
    document.documentElement.classList.toggle(
      "sheet-open",
      openPanels().length > 0 && matchMedia("(max-width: 48rem)").matches,
    );
    const open = (d as HTMLDetailsElement).open;
    moveFocus(d as HTMLDetailsElement);
    if (open && !(history.state as { kunuzPanel?: boolean } | null)?.kunuzPanel) {
      history.pushState({ ...(history.state as object | null), kunuzPanel: true }, "");
    } else if (
      !open &&
      openPanels().length === 0 &&
      (history.state as { kunuzPanel?: boolean } | null)?.kunuzPanel
    ) {
      closingByCode = true;
      history.back();
    }
  },
  true,
);

// Runs before the page router's own listener (capture), so closing a panel never navigates.
window.addEventListener(
  "popstate",
  (e) => {
    if (closingByCode) {
      closingByCode = false;
      e.stopImmediatePropagation();
      return;
    }
    if (openPanels().length > 0) {
      e.stopImmediatePropagation();
      closeAll();
    }
  },
  true,
);

document.addEventListener("click", (e) => {
  const inside = (e.target as Element | null)?.closest(PANEL);
  closeAll(inside);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeAll();
  if (e.key !== "Tab") return;
  const box = openPanels().map(dialogOf).find(Boolean);
  if (!box) return;
  const items = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.getClientRects().length);
  const first = items[0];
  const last = items[items.length - 1];
  if (!first || !last) return;
  const at = document.activeElement;
  const outside = !box.contains(at);
  if (e.shiftKey ? at === first || at === box || outside : at === last || outside) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  }
});
document.addEventListener("astro:page-load", () => {
  document.documentElement.classList.remove("sheet-open");
  addCloseButtons();
});
