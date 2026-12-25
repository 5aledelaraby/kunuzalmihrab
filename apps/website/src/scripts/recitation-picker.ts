/**
 * Reciter picker on surah pages (components/ReciterPicker.astro). Lists the recitations that contain
 * this surah, those with ayah follow-along first, with a search box over them; the choice is remembered
 * (the player and the download buttons use it).
 * Changing it while something plays switches the voice and continues from the same ayah (the
 * player listens for RECITATION_EVENT); a choice made in the player updates this list too.
 * Closing (Back, ✕, Escape, a tap outside) is the job of scripts/panels.ts, as for every panel.
 */
import { loadCatalog, type CatalogRecitation } from "../lib/catalog";
import { matchReciter, reciterIndex, reciterQuery, type ReciterIndex } from "../lib/reciter-search";
import { KEYS, read, write } from "../lib/storage";
import { uiNumber } from "../lib/ui-text";

export const RECITATION_EVENT = "kunuz:recitation";
let withTiming: Promise<Set<number>> | null = null;

function timingIds(): Promise<Set<number>> {
  withTiming ??= fetch("/audio-timing/reads.json")
    .then((r) => (r.ok ? (r.json() as Promise<{ recitations: number[] }>) : { recitations: [] }))
    .then((b) => new Set(b.recitations))
    .catch(() => new Set<number>());
  return withTiming;
}

interface Row {
  rec: CatalogRecitation;
  el: HTMLElement;
  index: ReciterIndex;
}
interface Group {
  label: string;
  recs: CatalogRecitation[];
  el?: HTMLElement;
  rows: Row[];
}

const PHONE = "(max-width: 48rem)";
const WITH_MOUSE = "(hover: hover) and (pointer: fine)";

class Picker {
  private chosen = 0;
  private drawn = false;
  private readonly ar: boolean;
  private readonly search: HTMLInputElement;
  private readonly status: HTMLElement;
  private readonly list: HTMLElement;
  private readonly sheet: HTMLElement;

  constructor(
    readonly box: HTMLDetailsElement,
    private readonly groups: Group[],
  ) {
    this.ar = box.dataset.locale === "ar";
    this.search = box.querySelector<HTMLInputElement>("[data-rp-search]")!;
    this.status = box.querySelector<HTMLElement>("[data-rp-status]")!;
    this.list = box.querySelector<HTMLElement>("[data-rp-list]")!;
    this.sheet = box.querySelector<HTMLElement>(".rp-sheet")!;
    const summary = box.querySelector("summary")!;
    summary.addEventListener("click", () => {
      if (box.open) return;
      this.draw();
      // Safari does not focus what is tapped; closing gives the focus back to this button.
      summary.focus({ preventScroll: true });
    });
    box.addEventListener("toggle", () => (box.open ? this.opened() : this.closed()));
    this.search.addEventListener("input", () => this.filter());
    this.search.addEventListener("focus", () => this.fit());
    this.search.addEventListener("blur", () => this.fit());
    this.search.addEventListener("keydown", (e) => this.searchKey(e));
    this.list.addEventListener("keydown", (e) => this.listKey(e));
    this.list.addEventListener("click", (e) => this.choose(this.rowOf(e.target)));
  }

  get value() {
    return this.chosen;
  }

  has(id: number) {
    return this.groups.some((g) => g.recs.some((r) => r.id === id));
  }

  /** Shows a recitation as the chosen one, on the button and in the list. */
  show(id: number) {
    const rec = this.groups.flatMap((g) => g.recs).find((r) => r.id === id);
    if (!rec) return;
    this.chosen = id;
    this.box.dataset.value = String(id);
    const now = this.box.querySelector<HTMLElement>("[data-rp-now]")!;
    now.textContent = `${this.nameOf(rec)} — ${this.styleOf(rec)}`;
    for (const row of this.rows()) row.el.setAttribute("aria-selected", String(row.rec.id === id));
    this.setTabStop();
  }

  /** The part of the screen that the keyboard leaves free: Safari puts the keyboard over the page. */
  fit() {
    const view = window.visualViewport;
    const typing =
      !!view &&
      this.box.open &&
      document.activeElement === this.search &&
      matchMedia(PHONE).matches &&
      document.documentElement.clientHeight - view.height > 140;
    this.sheet.classList.toggle("is-typing", typing);
    if (!typing) return;
    this.sheet.style.setProperty("--rp-top", `${view.offsetTop}px`);
    this.sheet.style.setProperty("--rp-height", `${view.height}px`);
  }

  private nameOf(r: CatalogRecitation) {
    return this.ar ? r.reciterAr : (r.reciterEn ?? r.reciterAr);
  }
  private styleOf(r: CatalogRecitation) {
    return this.ar ? r.nameAr : (r.nameEn ?? r.nameAr);
  }
  private rows() {
    return this.groups.flatMap((g) => g.rows);
  }
  private visible() {
    return [...this.list.querySelectorAll<HTMLElement>(".rp-row:not([hidden])")];
  }
  private rowOf(target: EventTarget | null) {
    return (target as Element | null)?.closest<HTMLElement>(".rp-row") ?? null;
  }

  /** The rows are made at the first opening: most visits never open the list. */
  private draw() {
    if (this.drawn) return;
    this.drawn = true;
    this.groups.forEach((g, n) => {
      const title = document.createElement("div");
      title.className = "rp-title";
      title.id = `rp-title-${n}`;
      title.setAttribute("role", "presentation");
      title.textContent = g.label;
      g.el = document.createElement("div");
      g.el.setAttribute("role", "group");
      g.el.setAttribute("aria-labelledby", title.id);
      g.rows = g.recs.map((rec) => this.row(rec));
      g.el.append(title, ...g.rows.map((r) => r.el));
      this.list.append(g.el);
    });
    this.show(this.chosen);
  }

  private row(rec: CatalogRecitation): Row {
    const el = document.createElement("div");
    el.className = "rp-row";
    el.setAttribute("role", "option");
    el.tabIndex = -1;
    el.dataset.recitation = String(rec.id);
    for (const [cls, text, arabicOnly] of [
      ["rp-name", this.nameOf(rec), !this.ar && rec.reciterEn === null],
      ["rp-style", this.styleOf(rec), !this.ar && rec.nameEn === null],
    ] as const) {
      const span = document.createElement("span");
      span.className = cls;
      span.textContent = text;
      if (arabicOnly) span.lang = "ar";
      // A space between the two, for what reads the row out as one line.
      el.append(span, " ");
    }
    const index = reciterIndex(
      [rec.reciterAr, rec.reciterEn],
      [rec.nameAr, rec.nameEn, rec.riwayahAr, rec.riwayahEn],
    );
    return { rec, el, index };
  }

  private filter() {
    const query = reciterQuery(this.search.value);
    const found = new Set<number>();
    for (const g of this.groups) {
      const first: HTMLElement[] = [];
      const rest: HTMLElement[] = [];
      for (const row of g.rows) {
        const match = query.length === 0 ? 1 : matchReciter(row.index, query);
        row.el.hidden = match === 0;
        if (match > 0) found.add(row.rec.reciterId);
        (match === 2 ? first : rest).push(row.el);
      }
      // Names that begin with what was typed come first in their group.
      g.el?.append(...first, ...rest);
      if (g.el) g.el.hidden = [...first, ...rest].every((el) => el.hidden);
    }
    const none = found.size === 0;
    this.status.classList.toggle("visually-hidden", !none);
    this.status.textContent = none
      ? (this.status.dataset.none ?? "")
      : query.length === 0
        ? ""
        : `${uiNumber(found.size)} ${this.status.dataset.count ?? ""}`;
    this.list.scrollTop = 0;
    this.setTabStop();
  }

  /** Tab reaches the list once, at the chosen reciter or else the first one; the arrows move in it. */
  private setTabStop(to?: HTMLElement) {
    const rows = this.visible();
    const stop = to ?? rows.find((el) => el.getAttribute("aria-selected") === "true") ?? rows[0];
    for (const row of this.rows()) row.el.tabIndex = row.el === stop ? 0 : -1;
  }

  private focusRow(el: HTMLElement | undefined) {
    if (!el) return;
    this.setTabStop(el);
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: "nearest" });
  }

  private opened() {
    this.draw();
    const row = this.list.querySelector<HTMLElement>('[aria-selected="true"]');
    if (row) this.list.scrollTop = row.offsetTop - (this.list.clientHeight - row.offsetHeight) / 2;
    if (!matchMedia(PHONE).matches) this.sheet.scrollIntoView({ block: "nearest" });
    // On a phone this would open the keyboard over the list before anyone asked for it.
    if (matchMedia(WITH_MOUSE).matches) this.search.focus({ preventScroll: true });
  }

  private closed() {
    this.search.value = "";
    this.filter();
    this.fit();
  }

  private searchKey(e: KeyboardEvent) {
    if (e.isComposing || (e.key !== "ArrowDown" && e.key !== "Enter")) return;
    e.preventDefault();
    const rows = this.visible();
    // «Search» on a phone's keyboard: puts it away and leaves the results.
    if (e.key === "Enter" && rows.length === 1 && this.search.value.trim()) this.choose(rows[0]);
    else this.focusRow(rows[0]);
  }

  private listKey(e: KeyboardEvent) {
    const rows = this.visible();
    const at = rows.indexOf(this.rowOf(e.target)!);
    if (at < 0 || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Enter" || e.key === " ") this.choose(rows[at]);
    else if (e.key === "ArrowDown") this.focusRow(rows[at + 1]);
    else if (e.key === "ArrowUp" && at === 0) this.search.focus();
    else if (e.key === "ArrowUp") this.focusRow(rows[at - 1]);
    else if (e.key === "Home") this.focusRow(rows[0]);
    else if (e.key === "End") this.focusRow(rows.at(-1));
    else {
      // Typing goes on in the search box.
      if (e.key.length === 1) this.search.focus();
      return;
    }
    e.preventDefault();
  }

  private choose(el: HTMLElement | null | undefined) {
    if (!el) return;
    const id = Number(el.dataset.recitation);
    this.box.open = false;
    if (id === this.chosen) return;
    write(KEYS.recitation, id);
    window.dispatchEvent(new CustomEvent(RECITATION_EVENT, { detail: id }));
  }
}

let picker: Picker | null = null;

async function init() {
  picker = null;
  const box = document.querySelector<HTMLDetailsElement>("details[data-recitation-picker]");
  const list = box?.querySelector<HTMLElement>("[data-rp-list]");
  if (!box || !list) return;
  const surah = Number(box.dataset.surah);
  const fallback = Number(box.dataset.defaultRecitation);
  const ar = box.dataset.locale === "ar";
  let catalog;
  try {
    catalog = await loadCatalog();
  } catch {
    return;
  }
  const recs = catalog.recitations.filter((r) => r.surahs.includes(surah));
  const timed = await timingIds();
  if (!box.isConnected) return;
  const chosen = read<number | null>(KEYS.recitation, null);
  const name = (r: CatalogRecitation) => (ar ? r.reciterAr : (r.reciterEn ?? r.reciterAr));
  const sorted = [...recs].sort((a, b) => name(a).localeCompare(name(b), ar ? "ar" : "en"));
  const words = (r: CatalogRecitation) => r.id >= 900_000; // Quran.com, word by word
  const all = [
    { label: list.dataset.labelWords ?? "", recs: sorted.filter(words) },
    { label: list.dataset.labelFollow ?? "", recs: sorted.filter((r) => timed.has(r.id) && !words(r)) },
    { label: list.dataset.labelOther ?? "", recs: sorted.filter((r) => !timed.has(r.id) && !words(r)) },
  ];
  const groups = all.filter((g) => g.recs.length > 0).map((g) => ({ ...g, rows: [] }));
  const first = groups[0]?.recs[0];
  if (!first) return;
  picker = new Picker(box, groups);
  picker.show([chosen, fallback].find((id) => id !== null && picker?.has(id)) ?? first.id);
  box.hidden = false;
}

document.addEventListener("astro:page-load", () => void init());
window.addEventListener(RECITATION_EVENT, (e) => {
  const id = (e as CustomEvent<number>).detail;
  if (picker && picker.value !== id) picker.show(id);
});
window.visualViewport?.addEventListener("resize", () => picker?.fit());
window.visualViewport?.addEventListener("scroll", () => picker?.fit());
