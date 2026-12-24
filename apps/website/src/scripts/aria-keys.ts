/**
 * Arrow keys inside tab rows and one-of-many button rows, the way screen reader and keyboard users
 * expect them (WAI-ARIA tabs and radio group): the arrows move to the next choice and pick it, Home
 * and End go to the ends. Left and right follow the page's reading direction.
 */
export {};

document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const from = (e.target as Element | null)?.closest<HTMLElement>("[role=tab], [role=radio]");
  const row = from?.closest<HTMLElement>("[role=tablist], [role=radiogroup]");
  if (!from || !row) return;
  const items = [...row.querySelectorAll<HTMLElement>("[role=tab], [role=radio]")].filter(
    (x) => x.offsetParent !== null && !x.hasAttribute("disabled"),
  );
  const rtl = getComputedStyle(row).direction === "rtl";
  const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: 1, ArrowUp: -1 }[e.key];
  const at = items.indexOf(from);
  const to =
    step !== undefined
      ? items[(at + step + items.length) % items.length]
      : e.key === "Home"
        ? items[0]
        : e.key === "End"
          ? items[items.length - 1]
          : undefined;
  if (!to || to === from) return;
  e.preventDefault();
  to.focus();
  to.click();
});
