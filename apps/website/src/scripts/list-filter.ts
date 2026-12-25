/** The search box over a long list (components/ListFilter.astro). */
import { inList, listQuery, listText } from "../lib/list-text";

const OUT = "data-lf-out";

/** The words of an entry, those of each part of it apart, also while another filter of the page hides it. */
function wordsOf(el: HTMLElement): string {
  if (el.dataset.find) return el.dataset.find;
  const parts: string[] = [];
  const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) parts.push(texts.currentNode.nodeValue ?? "");
  return parts.join(" ");
}

function start(box: HTMLElement) {
  const input = box.querySelector("input");
  const none = box.querySelector<HTMLElement>("[data-none]");
  const all = (selector: string | undefined) =>
    selector ? [...document.querySelectorAll<HTMLElement>(selector)] : [];
  if (!input || !none || box.dataset.ready) return;
  box.dataset.ready = "1";
  const { items = "", groups, aside } = box.dataset;
  // Read at the first letter: most visits never type here.
  let entries: { el: HTMLElement; text: string }[] | null = null;
  const show = () => {
    entries ??= all(items).map((el) => ({ el, text: listText(wordsOf(el)) }));
    const query = listQuery(input.value);
    let left = 0;
    for (const { el, text } of entries) {
      const fits = inList(text, query);
      el.toggleAttribute(OUT, !fits);
      if (fits) left++;
    }
    for (const group of all(groups))
      group.toggleAttribute(OUT, !group.querySelector(`:is(${items}):not([${OUT}])`));
    for (const el of all(aside)) el.toggleAttribute(OUT, query.length > 0);
    none.textContent = left === 0 ? (none.dataset.none ?? "") : "";
  };
  input.addEventListener("input", show);
  input.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.isComposing) return;
    e.preventDefault();
    const left = (entries ?? []).filter(({ el }) => !el.hasAttribute(OUT));
    // One entry left: Enter opens it. Otherwise it only puts a phone's keyboard away.
    if (input.value.trim() && left.length === 1)
      left[0]?.el.querySelector<HTMLAnchorElement>("a[href]")?.click();
    else input.blur();
  });
  // The browser may bring back what was typed before, as after the Back button.
  if (input.value) show();
}

document.addEventListener("astro:page-load", () => {
  document.querySelectorAll<HTMLElement>("[data-list-filter]").forEach(start);
});
