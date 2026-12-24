/** Keyboard focus inside a sheet or dialog: what Tab reaches, and keeping it there. */
const FOCUSABLE =
  "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex='0']";

/** The places Tab stops at inside a box, in order. What a closed <details> hides is not one of them. */
export function tabStops(box: Element): HTMLElement[] {
  return [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => {
    const closed = x.closest("details:not([open])");
    return (
      x.getClientRects().length > 0 && (!closed || (x.localName === "summary" && x.parentElement === closed))
    );
  });
}

/** On a Tab press: goes round from the last stop to the first (or back) instead of leaving the box. */
export function keepTabInside(box: Element, e: KeyboardEvent): void {
  const stops = tabStops(box);
  const first = stops[0];
  const last = stops.at(-1);
  if (e.key !== "Tab" || !first || !last) return;
  const at = document.activeElement;
  const outside = !box.contains(at);
  if (e.shiftKey ? at === first || at === box || outside : at === last || outside) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  }
}
