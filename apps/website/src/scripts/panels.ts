/**
 * Easy closing for every panel that opens (the reading settings, memorization, translations…):
 *  - the phone's or browser's Back button closes the open panel instead of leaving the page;
 *  - each panel gets a ✕ button; tapping outside or pressing Escape closes it too.
 * Panels are <details class="qc-panel"> elements with a .qc-pop child.
 */
export {};

const PANEL = "details.qc-panel";
let closingByCode = false;

const openPanels = () => [...document.querySelectorAll<HTMLDetailsElement>(`${PANEL}[open]`)];
const label = () => (document.documentElement.lang === "ar" ? "إغلاق" : "Close");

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
});
document.addEventListener("astro:page-load", () => {
  document.documentElement.classList.remove("sheet-open");
  addCloseButtons();
});
