/**
 * A list with a search box over it: the reciters, or any long list. It fills an empty box that a panel
 * or a sheet gives it (scripts/list-panel.ts, the player's sheet); its look is in styles/search-list.css.
 *  - Typing a part of a name leaves the matches (lib/list-search.ts), names that begin with it first.
 *  - From the box, ↓ goes to the rows; ↑ ↓ Home End move in them, Enter or Space chooses, and typing
 *    goes on in the box.
 *  - The microphone in the box takes the name by voice, where the browser can hear (voice-search.ts).
 *  - While a phone's keyboard is open, the sheet takes the part of the screen above it.
 */
import { listQuery, matchList, spokenQuery, type ListIndex } from "../lib/list-search";
import { ui, uiNumber } from "../lib/ui-text";
import { VoiceSearch, voiceSearchSupported, type VoiceProblem } from "./voice-search";

export interface ListItem {
  value: string;
  title: string;
  /** A second, quieter line. */
  detail?: string;
  /** The language of the title and of the detail, when it is not the page's. */
  titleLang?: string;
  detailLang?: string;
  /** What it is found by (listIndex in lib/list-search.ts). */
  index: ListIndex;
  /** Rows of the same thing (one reciter's recitations) count as one in what a screen reader hears. */
  countAs?: string;
}
export interface ListGroup {
  /** Empty: no title over the rows. */
  label: string;
  items: ListItem[];
}
export interface ListOptions {
  groups: ListGroup[];
  value: string;
  /** What is in the list («القارئ»), the hint in the search box, the words when nothing matches, and
   *  the unit of the number of matches («قارئ»). */
  words: { list: string; search: string; none: string; count: string };
  /** Up to this many rows are seen whole and need no search box; without it there always is one. */
  whole?: number;
  /** The panel or sheet that the list is in, the part that fits itself over the keyboard. */
  sheet: HTMLElement;
  onPick: (value: string) => void;
}

const PHONE = "(max-width: 48rem)";
const WITH_MOUSE = "(hover: hover) and (pointer: fine)";
const MIC =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 14.5a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5.5a3 3 0 0 0 3 3zm5.3-3a5.3 5.3 0 0 1-10.6 0H5a7 7 0 0 0 6 6.9V21h2v-2.6a7 7 0 0 0 6-6.9z" fill="currentColor"/></svg>';
let made = 0;

interface Row {
  item: ListItem;
  el: HTMLElement;
}

export class SearchList {
  private readonly box = document.createElement("div");
  private readonly search = document.createElement("input");
  private readonly mic = document.createElement("button");
  private readonly status = document.createElement("p");
  private readonly list = document.createElement("div");
  private readonly groups: { el: HTMLElement; rows: Row[] }[];
  private readonly off = new AbortController();
  private voice: VoiceSearch | null = null;

  constructor(
    host: HTMLElement,
    private readonly options: ListOptions,
  ) {
    const { words } = options;
    const { box, search, mic, status, list } = this;
    const signal = this.off.signal;
    box.className = "sl-box";
    search.className = "sl-search";
    search.type = "search";
    search.placeholder = words.search;
    search.setAttribute("aria-label", words.search);
    search.autocomplete = "off";
    search.spellcheck = false;
    search.setAttribute("autocorrect", "off");
    search.setAttribute("autocapitalize", "off");
    search.enterKeyHint = "search";
    mic.className = "sl-mic";
    mic.type = "button";
    mic.innerHTML = MIC;
    mic.title = ui("search.voice");
    mic.setAttribute("aria-label", ui("search.voice"));
    mic.setAttribute("aria-pressed", "false");
    mic.hidden = !voiceSearchSupported();
    box.append(search, mic);
    status.className = "sl-status visually-hidden";
    status.setAttribute("role", "status");
    list.className = "sl-list";
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-label", words.list);
    const id = ++made;
    this.groups = options.groups.map((g, n) => {
      const el = document.createElement("div");
      const rows = g.items.map((item) => ({ item, el: this.row(item) }));
      if (g.label) {
        const title = document.createElement("div");
        title.className = "sl-title";
        title.id = `sl-${id}-${n}`;
        title.setAttribute("role", "presentation");
        title.textContent = g.label;
        el.setAttribute("role", "group");
        el.setAttribute("aria-labelledby", title.id);
        el.append(title);
      } else el.setAttribute("role", "presentation");
      el.append(...rows.map((r) => r.el));
      return { el, rows };
    });
    list.append(...this.groups.map((g) => g.el));
    search.hidden = box.hidden = this.rows().length <= (options.whole ?? 0);
    host.replaceChildren(box, status, list);
    this.show(options.value);

    search.addEventListener("input", () => {
      this.voice?.cancel();
      this.filter();
    });
    search.addEventListener("focus", () => this.fit());
    search.addEventListener("blur", () => this.fit());
    search.addEventListener("keydown", (e) => this.searchKey(e));
    mic.addEventListener("click", () => this.listen());
    mic.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") this.searchKey(e);
    });
    list.addEventListener("keydown", (e) => this.listKey(e));
    list.addEventListener("click", (e) => this.pick(this.rowOf(e.target)));
    window.visualViewport?.addEventListener("resize", () => this.fit(), { signal });
    window.visualViewport?.addEventListener("scroll", () => this.fit(), { signal });
  }

  /** Marks the chosen one. */
  show(value: string) {
    for (const { item, el } of this.rows()) el.setAttribute("aria-selected", String(item.value === value));
    this.setTabStop();
  }

  /** When its sheet has opened: the chosen one is in sight, and with a mouse the search box is ready. */
  opened() {
    const row = this.list.querySelector<HTMLElement>('[aria-selected="true"]');
    if (row) this.list.scrollTop = row.offsetTop - (this.list.clientHeight - row.offsetHeight) / 2;
    // On a phone this would open the keyboard over the list before anyone asked for it.
    if (!matchMedia(WITH_MOUSE).matches) return;
    (this.search.hidden ? (row ?? this.visible()[0]) : this.search)?.focus({ preventScroll: true });
  }

  /** When its sheet has closed: the list is whole again for the next time. */
  closed() {
    this.voice?.cancel();
    this.search.value = "";
    this.filter();
    this.fit();
  }

  destroy() {
    this.voice?.cancel();
    this.off.abort();
    this.options.sheet.classList.remove("is-typing");
  }

  private row(item: ListItem) {
    const el = document.createElement("div");
    el.className = "sl-row";
    el.setAttribute("role", "option");
    el.tabIndex = -1;
    el.dataset.value = item.value;
    for (const [cls, text, lang] of [
      ["sl-name", item.title, item.titleLang],
      ["sl-detail", item.detail, item.detailLang],
    ] as const) {
      if (!text) continue;
      const span = document.createElement("span");
      span.className = cls;
      span.textContent = text;
      if (lang) span.lang = lang;
      // A space between the two, for what reads the row out as one line.
      el.append(span, " ");
    }
    return el;
  }

  private rows() {
    return this.groups.flatMap((g) => g.rows);
  }
  private visible() {
    return [...this.list.querySelectorAll<HTMLElement>(".sl-row:not([hidden])")];
  }
  private rowOf(target: EventTarget | null) {
    return (target as Element | null)?.closest<HTMLElement>(".sl-row") ?? null;
  }

  /** The part of the screen that the keyboard leaves free: Safari puts the keyboard over the page. */
  private fit() {
    const view = window.visualViewport;
    const { sheet } = this.options;
    const typing =
      !!view &&
      document.activeElement === this.search &&
      matchMedia(PHONE).matches &&
      document.documentElement.clientHeight - view.height > 140;
    sheet.classList.toggle("is-typing", typing);
    if (!typing) return;
    sheet.style.setProperty("--sl-top", `${view.offsetTop}px`);
    sheet.style.setProperty("--sl-height", `${view.height}px`);
  }

  /** The microphone: listens for one phrase; pressed again, it stops. */
  private listen() {
    if (this.mic.getAttribute("aria-pressed") === "true") return this.voice?.stop();
    // The keyboard, if it is open, gives the list its room back.
    this.search.blur();
    this.search.value = "";
    this.filter();
    this.mic.setAttribute("aria-pressed", "true");
    this.voice = new VoiceSearch({
      listening: () => {
        this.mic.classList.add("is-listening");
        this.search.placeholder = ui("search.voiceNow");
      },
      thinking: () => {
        this.mic.classList.remove("is-listening");
        this.search.placeholder = "…";
      },
      heard: (guesses, final) => this.heard(guesses, final),
      done: (problem) => {
        this.mic.setAttribute("aria-pressed", "false");
        this.mic.classList.remove("is-listening");
        this.search.placeholder = this.options.words.search;
        if (problem) this.tell(problem);
      },
    });
  }

  /** What was said so far goes in the box; the list follows once something in it is like it. */
  private heard(guesses: string[], final: boolean) {
    const items = this.rows().map((r) => r.item);
    const { text, found } = spokenQuery(
      items.map((i) => i.index),
      items.map((i) => `${i.title} ${i.detail ?? ""}`),
      guesses,
    );
    // Halfway through a name the words are shown as they come.
    const counts = final || (found && text === guesses[0]?.trim());
    this.search.value = counts ? text : (guesses[0] ?? "");
    if (counts) this.filter();
  }

  private tell(problem: VoiceProblem) {
    this.status.textContent = ui(
      problem === "denied"
        ? "search.voiceDenied"
        : problem === "silent"
          ? "search.voiceSilent"
          : "search.voiceFailed",
    );
    this.status.classList.remove("visually-hidden");
  }

  private filter() {
    const query = listQuery(this.search.value);
    const found = new Set<string>();
    for (const { el, rows } of this.groups) {
      const first: HTMLElement[] = [];
      const rest: HTMLElement[] = [];
      for (const { item, el: row } of rows) {
        const match = query.length === 0 ? 1 : matchList(item.index, query);
        row.hidden = match === 0;
        if (match > 0) found.add(item.countAs ?? item.value);
        (match === 2 ? first : rest).push(row);
      }
      // Names that begin with what was typed come first in their group.
      el.append(...first, ...rest);
      el.hidden = [...first, ...rest].every((r) => r.hidden);
    }
    const { none, count } = this.options.words;
    this.status.classList.toggle("visually-hidden", found.size > 0);
    this.status.textContent =
      found.size === 0 ? none : query.length === 0 ? "" : `${uiNumber(found.size)} ${count}`;
    this.list.scrollTop = 0;
    this.setTabStop();
  }

  /** Tab reaches the list once, at the chosen one or else the first; the arrows move in it. */
  private setTabStop(to?: HTMLElement) {
    const rows = this.visible();
    const stop = to ?? rows.find((el) => el.getAttribute("aria-selected") === "true") ?? rows[0];
    for (const { el } of this.rows()) el.tabIndex = el === stop ? 0 : -1;
  }

  private focusRow(el: HTMLElement | undefined) {
    if (!el) return;
    this.setTabStop(el);
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: "nearest" });
  }

  private searchKey(e: KeyboardEvent) {
    if (e.isComposing || (e.key !== "ArrowDown" && e.key !== "Enter")) return;
    e.preventDefault();
    e.stopPropagation();
    const rows = this.visible();
    // «Search» on a phone's keyboard: puts it away and leaves the results.
    if (e.key === "Enter" && rows.length === 1 && this.search.value.trim()) this.pick(rows[0]);
    else this.focusRow(rows[0]);
  }

  private listKey(e: KeyboardEvent) {
    const rows = this.visible();
    const at = rows.indexOf(this.rowOf(e.target)!);
    if (at < 0 || e.ctrlKey || e.metaKey || e.altKey) return;
    const { key } = e;
    // Typing goes on in the search box.
    const typed = key.length === 1 && key !== " ";
    if (key === "Enter" || key === " ") this.pick(rows[at]);
    else if (key === "ArrowDown") this.focusRow(rows[at + 1]);
    else if (key === "ArrowUp" && at === 0) this.search.focus();
    else if (key === "ArrowUp") this.focusRow(rows[at - 1]);
    else if (key === "Home") this.focusRow(rows[0]);
    else if (key === "End") this.focusRow(rows.at(-1));
    else if (typed) this.search.focus();
    else return;
    // The player listens for Space, K, J and L on the whole page.
    e.stopPropagation();
    if (!typed) e.preventDefault();
  }

  private pick(el: HTMLElement | null | undefined) {
    if (!el) return;
    const choose = () => this.options.onPick(el.dataset.value ?? "");
    const waiting = this.voice?.holdsPlayer ? this.voice : null;
    this.voice?.cancel();
    if (!waiting) return choose();
    // The surah goes on first: the player changes the reciter of what is playing.
    void waiting.over.then(() => setTimeout(choose, 60));
  }
}
