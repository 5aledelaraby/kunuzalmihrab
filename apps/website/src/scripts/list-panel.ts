/**
 * A button that shows the chosen one and opens a list with a search box (scripts/search-list.ts): a
 * sheet from the bottom on phones, a list under the button on wide screens. It is a panel like the
 * others, so Back, ✕, Escape and a tap outside close it (scripts/panels.ts).
 *
 * `searchSelect(select, …)` puts one in the place of a <select>. The <select> stays in the page, out of
 * sight, and holds the value: the page's script goes on reading `select.value`, setting it, filling it
 * with options and listening for "change".
 */
import { listIndex } from "../lib/list-search";
import { addCloseButtons } from "./panels";
import { SearchList, type ListGroup, type ListItem, type ListOptions } from "./search-list";

type PanelOptions = Pick<ListOptions, "words" | "onPick" | "whole"> & {
  /** Asked for when the button is drawn, and for the list at its first opening. */
  groups: () => ListGroup[];
};

export class ListPanel {
  private list: SearchList | null = null;
  private value = "";
  private readonly sheet: HTMLElement;
  private readonly now: HTMLElement;

  /** `box`: <details class="qc-panel list-pick">, as components/ReciterPicker.astro writes it. */
  constructor(
    private readonly box: HTMLDetailsElement,
    private readonly options: PanelOptions,
  ) {
    this.sheet = box.querySelector<HTMLElement>(".list-sheet")!;
    this.now = box.querySelector<HTMLElement>("[data-list-now]")!;
    const summary = box.querySelector("summary")!;
    summary.addEventListener("click", () => {
      if (box.open) return;
      this.draw();
      // Safari does not focus what is tapped; closing gives the focus back to this button.
      summary.focus({ preventScroll: true });
    });
    box.addEventListener("toggle", () => {
      if (!box.open) return this.list?.closed();
      this.draw().opened();
      this.sheet.scrollIntoView({ block: "nearest" });
    });
    document.addEventListener("astro:before-swap", () => this.list?.destroy(), { once: true });
  }

  private items(): ListItem[] {
    return this.options.groups().flatMap((g) => g.items);
  }

  get chosen() {
    return this.value;
  }

  has(value: string) {
    return this.items().some((i) => i.value === value);
  }

  /** Shows one as the chosen one, on the button and in the list. */
  show(value: string) {
    const item = this.items().find((i) => i.value === value);
    this.value = value;
    this.box.dataset.value = value;
    this.now.textContent = item ? [item.title, item.detail].filter(Boolean).join(" — ") : "";
    this.list?.show(value);
  }

  /** The things in the list have changed: it is made again at the next opening. */
  renew(value: string) {
    this.list?.destroy();
    this.list = null;
    if (this.box.open) this.draw();
    this.show(value);
  }

  /** The rows are made at the first opening: most visits never open the list. */
  private draw() {
    this.list ??= new SearchList(this.sheet.querySelector<HTMLElement>("[data-list]")!, {
      words: this.options.words,
      whole: this.options.whole,
      groups: this.options.groups(),
      value: this.value,
      sheet: this.sheet,
      onPick: (value) => {
        this.box.open = false;
        if (value !== this.value) this.options.onPick(value);
      },
    });
    return this.list;
  }
}

function panelFor(label: string) {
  const box = document.createElement("details");
  box.className = "qc-panel list-pick is-field";
  box.innerHTML = `<summary><span class="visually-hidden"></span><span class="list-now" data-list-now></span>
    <svg class="list-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.4 8.6 12 13.2l4.6-4.6L18 10l-6 6-6-6z" fill="currentColor"></path></svg></summary>
    <div class="qc-pop list-sheet" role="dialog"><div class="list-body" data-list></div></div>`;
  box.querySelector(".visually-hidden")!.textContent = `${label}: `;
  box.querySelector(".list-sheet")!.setAttribute("aria-label", label);
  return box;
}

/** The options of a <select>, with its groups. */
function groupsOf(select: HTMLSelectElement): ListGroup[] {
  const groups: ListGroup[] = [];
  for (const o of select.options) {
    if (o.hidden || o.disabled) continue;
    const label = o.parentElement instanceof HTMLOptGroupElement ? o.parentElement.label : "";
    if (groups.at(-1)?.label !== label) groups.push({ label, items: [] });
    groups.at(-1)!.items.push({
      value: o.value,
      title: o.text,
      // Made at the first search: some fields have hundreds of options.
      get index() {
        const index = listIndex([o.text]);
        Object.defineProperty(this, "index", { value: index });
        return index;
      },
    });
  }
  return groups;
}

/**
 * Puts the button and its list in the place of a <select>. Its field must not be a <label> (a press on
 * a row would go to the search box): use a <div> with the same class.
 * `groups`: better ones than the options as they are (a second line, other names to find them by).
 * `whole`: up to how many rows go without a search box.
 */
export function searchSelect(
  select: HTMLSelectElement,
  options: Pick<ListOptions, "words" | "whole"> & { groups?: () => ListGroup[] },
): ListPanel {
  const box = panelFor(options.words.list);
  let groups: ListGroup[] | null = null;
  const panel = new ListPanel(box, {
    words: options.words,
    whole: options.whole,
    groups: () => (groups ??= (options.groups ?? (() => groupsOf(select)))()),
    onPick: (value) => {
      select.value = value;
      // The two events of a <select>: some pages listen to the first, others to the second.
      for (const type of ["input", "change"]) select.dispatchEvent(new Event(type, { bubbles: true }));
    },
  });
  // The page's script sets the value without an event: the button follows.
  const native = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!;
  Object.defineProperty(select, "value", {
    configurable: true,
    get: () => native.get!.call(select) as string,
    set: (v: string) => {
      native.set!.call(select, v);
      panel.show(select.value);
    },
  });
  select.hidden = true;
  new MutationObserver(() => {
    groups = null;
    panel.renew(select.value);
  }).observe(select, { childList: true, subtree: true, attributeFilter: ["hidden", "disabled"] });
  select.after(box);
  panel.show(select.value);
  addCloseButtons();
  return panel;
}
