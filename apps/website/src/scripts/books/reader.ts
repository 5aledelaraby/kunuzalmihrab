/**
 * The book reader: contents, search in the book, bookmarks, going to a printed page, text size and
 * the rest, on the page of one book (pages/[locale]/books/[book].astro).
 *
 * The page itself is a normal page about the book. Its address with a number, such as #12.3, opens
 * the book there (page 12, paragraph 3): that is what a shared link, a bookmark and the phone's Back
 * button use. Text is downloaded a few pages at a time (store.ts).
 */
import type { BookWords } from "../../lib/books/ui";
import { PAGE_MARK, partHtml, plain, type FormatOptions } from "../../lib/books/format";
import { fold } from "../../lib/books/words";
import { KEYS, pushCapped, read, write, type BookMark, type BookPlace } from "../../lib/storage";
import { find, type Hit } from "./find";
import { showHits } from "./results";
import {
  contentsOf,
  drop,
  isKept,
  keep,
  pageOf,
  warm,
  type Contents,
  type Heading,
  type Place,
} from "./store";

interface BookData extends Place {
  title: string;
  author: string;
  wordsV: string;
  stop: string[];
  suras: string[];
  ayas: number[];
}
interface Look {
  size: number;
  space: "tight" | "normal" | "wide";
  font: "site" | "naskh";
  mode: "scroll" | "pages";
  numbers: boolean;
}
const LOOK: Look = { size: 1, space: "normal", font: "site", mode: "scroll", numbers: true };

function start() {
  const root = document.querySelector<HTMLElement>("[data-book]");
  if (!root) return;
  const book = JSON.parse(root.dataset.book ?? "{}") as BookData;
  const L = JSON.parse(root.dataset.words ?? "{}") as BookWords;
  const locale = root.dataset.locale ?? "ar";
  const html = document.documentElement;
  const path = location.pathname;
  const leaving = new AbortController();
  const on = { signal: leaving.signal };
  document.addEventListener(
    "astro:before-swap",
    () => {
      leaving.abort();
      delete html.dataset.bk;
      delete html.dataset.bkBars;
    },
    { once: true },
  );

  const $ = <T extends HTMLElement>(q: string) => {
    const e = root.querySelector<T>(q);
    if (!e) throw new Error(`book page: ${q} is missing`);
    return e;
  };
  const digits = (n: number | string) =>
    locale === "ar" ? String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d) : String(n);
  const fill = (s: string, n: number) => s.replace("{n}", digits(n));
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = "") => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };
  const format: FormatOptions = {
    vols: book.vols,
    suras: book.suras,
    ayas: book.ayas,
    quran: "/ar/quran",
    digits,
    volume: L.volume,
    page: L.page,
  };

  const box = $("[data-text]");
  const status = $("[data-status]");
  const chapter = $("[data-chapter]");
  const progress = $("[data-progress]");
  const slider = $<HTMLInputElement>("[data-slider]");
  const actions = $("[data-actions]");
  const toast = $("[data-toast]");

  let contents: Contents | null = null;
  const pages = new Map<number, string[]>();
  let first = 0;
  let last = -1;
  let here = { part: 0, block: 0 };
  let marked: ReadonlySet<string> | undefined;
  let run = 0;
  let quiet = 0;

  const say = (text: string) => {
    toast.textContent = text;
    toast.hidden = false;
    window.clearTimeout(quiet);
    quiet = window.setTimeout(() => (toast.hidden = true), 2200);
  };
  const reading = () => html.dataset.bk === "read";
  const loadContents = async () => (contents ??= await contentsOf(book));
  const getPage = async (part: number) => {
    const had = pages.get(part);
    if (had) return had;
    const blocks = await pageOf(book, part);
    pages.set(part, blocks);
    return blocks;
  };

  // ---------------------------------------------------------------- how the text looks
  const look: Look = { ...LOOK, ...read<Partial<Look>>(KEYS.bookReader, {}) };
  function applyLook() {
    root!.style.setProperty("--bk-size", String(look.size));
    root!.dataset.space = look.space;
    root!.dataset.font = look.font;
    root!.dataset.mode = look.mode;
    root!.dataset.numbers = look.numbers ? "on" : "off";
    root!.querySelectorAll<HTMLElement>("[data-look]").forEach((b) => {
      const [k, v] = (b.dataset.look ?? "").split("=");
      b.setAttribute("aria-pressed", String(String(look[k as keyof Look]) === v));
    });
    $("[data-size-now]").textContent = `${digits(Math.round(look.size * 100))}٪`.replace(
      "٪",
      locale === "ar" ? "٪" : "%",
    );
  }
  applyLook();

  // ---------------------------------------------------------------- headings
  const before = (a: Heading, part: number, block: number) => a[2] < part || (a[2] === part && a[3] <= block);
  /** The heading a place is under: its position in the list of contents. */
  function headingAt(part: number, block: number): number {
    const toc = contents?.toc ?? [];
    let lo = 0;
    let hi = toc.length - 1;
    let at = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const h = toc[mid];
      if (h && before(h, part, block)) {
        at = mid;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    return at;
  }
  const chapterName = (part: number, block: number) => contents?.toc[headingAt(part, block)]?.[1] ?? "";
  /** "2/15" (volume and page of the printed edition) for a paragraph. */
  function printed(part: number, block: number): [number, number] | null {
    const blocks = pages.get(part) ?? [];
    let found: [number, number] | null = null;
    for (let i = 0; i <= block && i < blocks.length; i++)
      for (const m of (blocks[i] ?? "").matchAll(PAGE_MARK)) {
        if (i === block && found && (m.index ?? 0) > 2) break;
        found = [Number(m[1]), Number(m[2])];
      }
    return found ?? contents?.pages[part] ?? null;
  }
  const pageName = (p: [number, number] | null) =>
    !p || p[1] === 0
      ? ""
      : `${book.vols > 1 ? `${L.volume} ${digits(p[0])}، ` : ""}${L.page} ${digits(p[1])}`;

  // ---------------------------------------------------------------- showing pages
  function section(part: number, blocks: string[]) {
    const s = make("section", "bk-part");
    s.dataset.part = String(part);
    s.innerHTML = partHtml(blocks, marked ? { ...format, mark: marked } : format);
    return s;
  }
  function edges() {
    $("[data-earlier]").hidden = look.mode === "pages" || first === 0;
    $("[data-end]").hidden = last < book.parts - 1;
    $<HTMLButtonElement>("[data-prev]").disabled = here.part === 0;
    $<HTMLButtonElement>("[data-next]").disabled = here.part >= book.parts - 1;
  }
  async function more() {
    if (look.mode === "pages" || last >= book.parts - 1) return;
    const mine = run;
    const part = last + 1;
    last = part;
    try {
      const blocks = await getPage(part);
      if (mine !== run) return;
      box.append(section(part, blocks));
      warm(book, part + 3);
      edges();
      if (nearEnd()) void more();
    } catch (err) {
      if (mine !== run) return;
      last = part - 1;
      failed(err, () => void more());
    }
  }
  const nearEnd = () => html.scrollHeight - (scrollY + innerHeight) < innerHeight * 1.5;
  async function earlier() {
    if (first === 0) return;
    const part = first - 1;
    const blocks = await getPage(part);
    if (part !== first - 1) return;
    const old = html.scrollHeight;
    box.prepend(section(part, blocks));
    first = part;
    scrollBy(0, html.scrollHeight - old);
    edges();
  }
  function failed(err: unknown, again: () => void) {
    console.warn("[kunuz-al-mihrab] book text unavailable", err);
    status.replaceChildren(L.failed);
    const b = make("button", "btn", L.retry);
    b.type = "button";
    b.onclick = () => {
      status.replaceChildren();
      again();
    };
    status.append(b);
  }

  const addressOf = (part: number, block: number) => `#${part + 1}${block > 0 ? `.${block + 1}` : ""}`;
  interface Go {
    /** "push": the Back button returns to where one was; "replace": it does not. */
    history?: "push" | "replace" | "none";
    marks?: ReadonlySet<string>;
  }
  /** Opens the book at a place. */
  async function open(part: number, block = 0, how: Go = {}) {
    const mine = ++run;
    part = Math.max(0, Math.min(book.parts - 1, part));
    const url = path + addressOf(part, block);
    if (how.history === "push")
      history.pushState({ ...(history.state as object | null), bkSheet: false }, "", url);
    else if (how.history === "replace")
      history.replaceState({ ...(history.state as object | null), bkSheet: false }, "", url);
    const was = reading();
    html.dataset.bk = "read";
    html.dataset.bkBars = "on";
    actions.hidden = true;
    marked = how.marks;
    if (!was) box.replaceChildren();
    const slow = window.setTimeout(() => (status.textContent = L.loading), 250);
    try {
      const [blocks] = await Promise.all([getPage(part), loadContents()]);
      if (mine !== run) return;
      status.replaceChildren();
      const s = section(part, blocks);
      box.replaceChildren(s);
      first = last = part;
      here = { part, block };
      const mark = marked ? s.querySelector<HTMLElement>("mark") : null;
      const target =
        (block > 0 && s.querySelector<HTMLElement>(`[data-b="${block}"]`)) ||
        mark?.closest<HTMLElement>("[data-b]");
      if (target) {
        const top = target.getBoundingClientRect().top + scrollY - $("[data-top]").offsetHeight - 24;
        scrollTo({ top: Math.max(0, top), behavior: "instant" });
        if (!mark) {
          target.classList.add("bk-flash");
          window.setTimeout(() => target.classList.remove("bk-flash"), 1800);
        }
      } else scrollTo({ top: 0, behavior: "instant" });
      moved(true);
      void more();
      warm(book, part + 1);
    } catch (err) {
      if (mine !== run) return;
      failed(err, () => void open(part, block, { ...how, history: "none" }));
    } finally {
      window.clearTimeout(slow);
    }
  }
  function leave(push: boolean) {
    run++;
    if (push) history.pushState({ ...(history.state as object | null), bkSheet: false }, "", path);
    delete html.dataset.bk;
    delete html.dataset.bkBars;
    actions.hidden = true;
    scrollTo({ top: 0, behavior: "instant" });
    resume();
  }

  // ---------------------------------------------------------------- following the reader
  let saving = 0;
  /** Finds the paragraph at the top of the screen and remembers it. */
  function moved(now = false) {
    if (!reading()) return;
    const line = $("[data-top]").offsetHeight + 32;
    let sec: HTMLElement | null = null;
    for (const s of box.children) {
      if (s.getBoundingClientRect().bottom > line) {
        sec = s as HTMLElement;
        break;
      }
    }
    sec ??= box.lastElementChild as HTMLElement | null;
    if (!sec) return;
    const part = Number(sec.dataset.part);
    let block = 0;
    for (const b of sec.querySelectorAll<HTMLElement>("[data-b]")) {
      if (b.getBoundingClientRect().bottom > line) {
        block = Number(b.dataset.b);
        break;
      }
    }
    here = { part, block };
    const r = sec.getBoundingClientRect();
    const inPart = Math.min(1, Math.max(0, (line - r.top) / Math.max(1, r.height)));
    const at01 = Math.min(1, (part + inPart) / book.parts);
    const name = chapterName(part, block);
    chapter.textContent = name;
    const p = printed(part, block);
    progress.textContent = [pageName(p), `${digits(Math.round(at01 * 100))}${locale === "ar" ? "٪" : "%"}`]
      .filter(Boolean)
      .join(" · ");
    slider.value = String(part + 1);
    slider.style.setProperty("--at", `${((part + inPart) / book.parts) * 100}%`);
    edges();
    window.clearTimeout(saving);
    saving = window.setTimeout(
      () => {
        if (!reading()) return;
        const place: BookPlace = {
          slug: book.slug,
          title: book.title,
          part,
          block,
          at01,
          chapter: name,
          at: Date.now(),
        };
        pushCapped<BookPlace>(KEYS.books, place, (a, b) => a.slug === b.slug, 60);
        if (location.pathname === path)
          history.replaceState(history.state, "", path + addressOf(part, block));
      },
      now ? 0 : 450,
    );
  }
  let lastY = 0;
  let frame = 0;
  addEventListener(
    "scroll",
    () => {
      if (frame || !reading()) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const y = scrollY;
        if (Math.abs(y - lastY) > 12) {
          html.dataset.bkBars = y > lastY && y > 140 && !nearBottom() ? "off" : "on";
          lastY = y;
        }
        if (nearEnd()) void more();
        moved();
      });
    },
    { ...on, passive: true },
  );
  const nearBottom = () => html.scrollHeight - (scrollY + innerHeight) < 40;

  // ---------------------------------------------------------------- the book's own page
  function resume() {
    const place = read<BookPlace[]>(KEYS.books, []).find((b) => b.slug === book.slug);
    const b = $<HTMLButtonElement>("[data-resume]");
    b.hidden = !place;
    if (place) {
      $("[data-resume-at]").textContent = place.chapter ?? "";
      b.onclick = () => void open(place.part, place.block, { history: "push" });
      $("[data-start]").classList.remove("btn-primary");
    }
  }
  resume();

  // ---------------------------------------------------------------- sheets
  type SheetName = "contents" | "search" | "settings";
  const sheet = (name: SheetName) => $<HTMLDialogElement>(`dialog[data-sheet="${name}"]`);
  const openSheet = () => root.querySelector<HTMLDialogElement>("dialog[open]");
  /** The recitation player's own sheet or full view lies over the book: Back and the keys are for it. */
  const playerOpen = () => document.querySelector(".player-sheet, .np") !== null;
  function showSheet(name: SheetName) {
    openSheet()?.close();
    actions.hidden = true;
    const d = sheet(name);
    d.showModal();
    if (!(history.state as { bkSheet?: boolean } | null)?.bkSheet)
      history.pushState({ ...(history.state as object | null), bkSheet: true }, "");
    if (name === "contents") void showContents();
    if (name === "search") $<HTMLInputElement>("[data-q]").focus();
  }
  /** Closing by a button takes the sheet's own history entry away, so Back never needs two presses. */
  function closeSheet() {
    openSheet()?.close();
    if ((history.state as { bkSheet?: boolean } | null)?.bkSheet) {
      skip = true;
      history.back();
    }
  }
  /** From a sheet to a place: the sheet's history entry becomes the place's. */
  function go(part: number, block = 0, marks?: ReadonlySet<string>) {
    const from = (history.state as { bkSheet?: boolean } | null)?.bkSheet ? "replace" : "push";
    openSheet()?.close();
    void open(part, block, { history: from, ...(marks ? { marks } : {}) });
  }
  let skip = false;
  addEventListener(
    "popstate",
    (e) => {
      if (location.pathname !== path || playerOpen()) return;
      e.stopImmediatePropagation();
      if (skip) {
        skip = false;
        return;
      }
      const d = openSheet();
      if (d) {
        d.close();
        return;
      }
      route();
    },
    { ...on, capture: true },
  );
  root.querySelectorAll<HTMLDialogElement>("dialog").forEach((d) => {
    d.addEventListener("cancel", (e) => {
      e.preventDefault();
      closeSheet();
    });
    d.addEventListener("click", (e) => {
      if (e.target === d) closeSheet();
    });
  });

  // ---------------------------------------------------------------- contents, bookmarks, printed page
  let listed = false;
  const link = (h: Heading, deep: boolean) => {
    const a = make("a", deep ? "bk-toc-a deep" : "bk-toc-a");
    a.href = addressOf(h[2], h[3]);
    a.textContent = h[1];
    a.addEventListener("click", (e) => {
      e.preventDefault();
      go(h[2], h[3]);
    });
    return a;
  };
  /** Adds rows a screenful at a time: some books have thousands of headings. */
  function fillList(ul: HTMLElement, rows: (() => HTMLElement)[]) {
    ul.replaceChildren();
    let n = 0;
    const step = () => {
      const frag = document.createDocumentFragment();
      for (const end = Math.min(rows.length, n + 150); n < end; n++) {
        const li = make("li");
        const row = rows[n];
        if (row) li.append(row());
        frag.append(li);
      }
      ul.append(frag);
      if (n < rows.length) {
        const li = make("li");
        ul.append(li);
        const seen = new IntersectionObserver(
          (es) => {
            if (!es.some((x) => x.isIntersecting)) return;
            seen.disconnect();
            li.remove();
            step();
          },
          { rootMargin: "400px" },
        );
        seen.observe(li);
      }
    };
    step();
  }
  async function showContents() {
    const ul = $("[data-toc]");
    let toc: Heading[];
    try {
      ({ toc } = await loadContents());
    } catch (err) {
      console.warn("[kunuz-al-mihrab] contents unavailable", err);
      ul.textContent = L.failed;
      return;
    }
    if (!listed) {
      listed = true;
      const top = Math.min(...toc.map((h) => h[0]));
      const groups: { head: Heading; rows: Heading[]; at: number }[] = [];
      toc.forEach((h, i) => {
        const g = groups[groups.length - 1];
        if (h[0] === top || !g) groups.push({ head: h, rows: [], at: i });
        else g.rows.push(h);
      });
      const now = headingAt(here.part, here.block);
      fillList(
        ul,
        groups.map((g) => () => {
          const mine = now >= g.at && now <= g.at + g.rows.length;
          if (g.rows.length === 0) {
            const a = link(g.head, false);
            if (mine && reading()) a.setAttribute("aria-current", "true");
            return a;
          }
          const d = make("details");
          const s = make("summary");
          const name = make("span", "", g.head[1]);
          s.append(name, make("span", "bk-count", digits(g.rows.length)));
          const inner = make("ul");
          const show = () => {
            if (inner.childElementCount) return;
            fillList(inner, [
              () => link(g.head, true),
              ...g.rows.map((h, k) => () => {
                const a = link(h, true);
                a.style.setProperty("--in", String(h[0] - top - 1));
                if (reading() && g.at + k + 1 === now) a.setAttribute("aria-current", "true");
                return a;
              }),
            ]);
          };
          d.append(s, inner);
          d.addEventListener("toggle", show);
          if (mine && reading()) {
            d.open = true;
            show();
          }
          return d;
        }),
      );
    }
    showMarks();
    window.setTimeout(
      () => ul.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "center" }),
      60,
    );
  }
  sheet("contents").addEventListener("close", () => {
    listed = false;
    $<HTMLInputElement>("[data-toc-filter]").value = "";
  });
  let typing = 0;
  $<HTMLInputElement>("[data-toc-filter]").addEventListener("input", (e) => {
    window.clearTimeout(typing);
    const q = fold((e.target as HTMLInputElement).value.trim());
    typing = window.setTimeout(() => {
      if (!q) {
        listed = false;
        void showContents();
        return;
      }
      const words = q.split(/\s+/);
      const rows = (contents?.toc ?? []).filter((h) => {
        const t = fold(h[1]);
        return words.every((w) => t.includes(w));
      });
      const ul = $("[data-toc]");
      if (rows.length === 0) ul.textContent = L.none;
      else
        fillList(
          ul,
          rows.map((h) => () => link(h, false)),
        );
    }, 180);
  });
  root.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((b) =>
    b.addEventListener("click", () => {
      root
        .querySelectorAll<HTMLButtonElement>("[data-tab]")
        .forEach((x) => x.setAttribute("aria-selected", String(x === b)));
      root
        .querySelectorAll<HTMLElement>("[data-pane]")
        .forEach((p) => (p.hidden = p.dataset.pane !== b.dataset.tab));
    }),
  );

  const myMarks = () => read<BookMark[]>(KEYS.bookMarks, []);
  function showMarks() {
    const ul = $("[data-marks]");
    const mine = myMarks().filter((m) => m.slug === book.slug);
    if (mine.length === 0) {
      ul.replaceChildren(make("li", "muted", L.noMarks));
      return;
    }
    ul.replaceChildren(
      ...mine.map((m) => {
        const li = make("li", "bk-mark");
        const a = make("a");
        a.href = addressOf(m.part, m.block);
        a.append(make("strong", "", m.chapter ?? ""), make("span", "muted small", m.words));
        a.addEventListener("click", (e) => {
          e.preventDefault();
          go(m.part, m.block);
        });
        const x = make("button", "bk-x", "✕");
        x.type = "button";
        x.setAttribute("aria-label", L.remove);
        x.onclick = () => {
          write(
            KEYS.bookMarks,
            myMarks().filter((o) => !(o.slug === m.slug && o.part === m.part && o.block === m.block)),
          );
          showMarks();
        };
        li.append(a, x);
        return li;
      }),
    );
  }
  $<HTMLFormElement>("[data-goto]").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    const western = (s: string) =>
      s
        .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
        .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
    const vol = Number(western(String(f.get("vol") ?? "1"))) || 1;
    const page = Number(western(String(f.get("page") ?? "")));
    void toPrinted(vol, page);
  });
  /** The page here in which a page of the printed edition begins. */
  async function toPrinted(vol: number, page: number) {
    const { pages: marks } = await loadContents();
    const note = $("[data-goto-note]");
    let at = -1;
    for (let i = 0; i < marks.length; i++) {
      const m = marks[i];
      if (!m || m[0] !== vol) continue;
      if (m[1] <= page) at = i;
      else break;
    }
    if (at < 0) at = marks.findIndex((m) => m[0] === vol);
    if (at < 0 || !page) {
      note.textContent = L.noPage;
      return;
    }
    for (const part of [at, at + 1]) {
      if (part >= book.parts) break;
      const blocks = await getPage(part);
      const block = blocks.findIndex((b) => b.includes(`⟦${vol}:${page}⟧`));
      if (block >= 0) {
        note.textContent = "";
        go(part, block);
        return;
      }
    }
    note.textContent = "";
    go(at);
  }

  // ---------------------------------------------------------------- search in the book
  let asked = 0;
  async function search(q: string, phrase: boolean) {
    const mine = ++asked;
    const out = $("[data-results]");
    const count = $("[data-count]");
    out.replaceChildren();
    if (fold(q).replace(/[^\u0621-\u064a]/g, "").length < 2) {
      count.textContent = "";
      return;
    }
    count.textContent = L.looking;
    try {
      const found = await find(
        q,
        [{ from: book.base, to: book.base + book.parts }],
        new Set(book.stop),
        book.wordsV,
      );
      if (mine !== asked) return;
      count.textContent =
        found.hits.length === 0 ? L.none : fill(found.some ? L.foundSome : L.found, found.hits.length);
      if (phrase) count.textContent = found.hits.length === 0 ? L.none : "";
      // In one book, results are easier to follow in the book's own order.
      const hits = found.some ? found.hits : [...found.hits].sort((a: Hit, b: Hit) => a.gid - b.gid);
      await showHits(out, hits, {
        query: q,
        phrase: phrase && !found.some,
        terms: found.terms,
        words: L,
        digits,
        page: (gid) => getPage(gid - book.base),
        title: (gid, block) => chapterName(gid - book.base, block),
        pick: (gid, block) => go(gid - book.base, block, found.terms),
        href: (gid, block) => addressOf(gid - book.base, block),
        live: () => mine === asked,
      });
    } catch (err) {
      if (mine !== asked) return;
      console.warn("[kunuz-al-mihrab] search in the book failed", err);
      count.textContent = L.failed;
    }
  }
  const form = $<HTMLFormElement>("[data-search]");
  const ask = () => {
    const f = new FormData(form);
    void loadContents().catch(() => undefined);
    void search(String(f.get("q") ?? ""), f.get("phrase") === "on");
  };
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    ask();
    $<HTMLInputElement>("[data-q]").blur();
  });
  form.addEventListener("input", () => {
    window.clearTimeout(typing);
    typing = window.setTimeout(ask, 350);
  });

  // ---------------------------------------------------------------- a paragraph: copy, share, bookmark, link
  let chosen: { part: number; block: number; el: HTMLElement } | null = null;
  function choose(el: HTMLElement | null) {
    chosen?.el.classList.remove("bk-chosen");
    const part = Number(el?.closest<HTMLElement>("[data-part]")?.dataset.part);
    if (!el || (chosen && chosen.el === el) || Number.isNaN(part)) {
      chosen = null;
      actions.hidden = true;
      return;
    }
    chosen = { part, block: Number(el.dataset.b), el };
    el.classList.add("bk-chosen");
    actions.hidden = false;
    html.dataset.bkBars = "on";
    const c = chosen;
    const has = myMarks().some((m) => m.slug === book.slug && m.part === c.part && m.block === c.block);
    $("[data-do='mark']").setAttribute("aria-pressed", String(has));
  }
  box.addEventListener("click", (e) => {
    const t = e.target as Element;
    if (t.closest("a, button") || (getSelection()?.toString().length ?? 0) > 0) return;
    choose(t.closest<HTMLElement>("[data-b]"));
  });
  box.addEventListener("keydown", (e) => {
    if (e.key === "Enter") choose((e.target as Element).closest<HTMLElement>("[data-b]"));
  });
  const linkTo = (part: number, block: number) => `${location.origin}${path}${addressOf(part, block)}`;
  function quoted() {
    if (!chosen) return null;
    const { part, block } = chosen;
    const words = plain((pages.get(part) ?? [])[block] ?? "");
    const p = pageName(printed(part, block));
    return { words, cite: `[${book.title}، ${book.author}${p ? `، ${p}` : ""}]`, url: linkTo(part, block) };
  }
  async function copy(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const a = make("textarea");
      a.value = text;
      a.style.position = "fixed";
      a.style.opacity = "0";
      document.body.append(a);
      a.select();
      document.execCommand("copy");
      a.remove();
    }
    say(done);
  }
  actions.addEventListener("click", (e) => {
    const what = (e.target as Element).closest<HTMLElement>("[data-do]")?.dataset.do;
    const q = quoted();
    if (!what || !q || !chosen) return;
    if (what === "copy") void copy(`${q.words}\n${q.cite}\n${q.url}`, L.copied);
    if (what === "link") void copy(q.url, L.linkCopied);
    if (what === "share") {
      if (typeof navigator.share === "function")
        void navigator.share({ text: `${q.words}\n${q.cite}`, url: q.url }).catch(() => undefined);
      else void copy(`${q.words}\n${q.cite}\n${q.url}`, L.copied);
    }
    if (what === "mark") {
      const { part, block } = chosen;
      const all = myMarks();
      const rest = all.filter((m) => !(m.slug === book.slug && m.part === part && m.block === block));
      const had = rest.length < all.length;
      if (!had)
        rest.unshift({
          slug: book.slug,
          title: book.title,
          part,
          block,
          words: q.words.slice(0, 140),
          chapter: chapterName(part, block),
          at: Date.now(),
        });
      write(KEYS.bookMarks, rest.slice(0, 500));
      $("[data-do='mark']").setAttribute("aria-pressed", String(!had));
      say(had ? L.unmarked : L.marked);
      return;
    }
    choose(null);
  });

  // ---------------------------------------------------------------- keeping the book on the device
  let onDevice = false;
  const keepers = [...root.querySelectorAll<HTMLButtonElement>("[data-keep]")];
  const showKept = () =>
    keepers.forEach((b) => {
      b.setAttribute("aria-pressed", String(onDevice));
      const s = b.querySelector("span");
      if (s) s.textContent = onDevice ? L.kept : L.keep;
      b.title = onDevice ? L.drop : L.keep;
    });
  if ("caches" in globalThis) {
    keepers.forEach((b) => (b.hidden = false));
    void isKept(book).then((k) => {
      onDevice = k;
      showKept();
    });
  }
  let busy = false;
  async function toggleKeep() {
    if (busy) return;
    busy = true;
    try {
      if (onDevice) {
        await drop(book, path);
        onDevice = false;
      } else {
        await keep(book, path, (d) => {
          keepers.forEach((b) => {
            const s = b.querySelector("span");
            if (s) s.textContent = fill(L.keeping, Math.round(d * 100));
          });
        });
        onDevice = true;
        say(L.kept);
      }
    } catch (err) {
      console.warn("[kunuz-al-mihrab] keeping the book failed", err);
      say(L.keepFailed);
    } finally {
      busy = false;
      showKept();
    }
  }

  // ---------------------------------------------------------------- buttons
  /** The paragraph at which the opening on the book's own page fades out. */
  const faded = () => {
    const text = $(".bk-opening .bk-text");
    const end = text.getBoundingClientRect().bottom - 120;
    const next = [...text.querySelectorAll<HTMLElement>("[data-b]")].find(
      (x) => x.getBoundingClientRect().bottom > end,
    );
    return Number(next?.dataset.b ?? 0);
  };
  const step = (by: number) => {
    const to = here.part + by;
    if (to < 0 || to >= book.parts) return;
    void open(to, 0, { history: "replace" });
  };
  root.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLElement>(
      "[data-start],[data-go-on],[data-leave],[data-show],[data-close],[data-prev],[data-next],[data-earlier],[data-look],[data-zoom],[data-keep],[data-to]",
    );
    if (!b) return;
    const d = b.dataset;
    if ("start" in d) void open(0, 0, { history: "push" });
    else if ("goOn" in d) void open(0, faded(), { history: "push" });
    else if ("to" in d) {
      e.preventDefault();
      const [p = "0", k = "0"] = (d.to ?? "").split(".");
      void open(Number(p), Number(k), { history: "push" });
    } else if ("leave" in d) leave(true);
    else if ("show" in d) showSheet(d.show as SheetName);
    else if ("close" in d) closeSheet();
    else if ("prev" in d) step(-1);
    else if ("next" in d) step(1);
    else if ("earlier" in d) void earlier();
    else if ("keep" in d) void toggleKeep();
    else if ("zoom" in d) {
      look.size = Math.min(2, Math.max(0.8, Math.round((look.size + Number(d.zoom) * 0.1) * 10) / 10));
      write(KEYS.bookReader, look);
      applyLook();
    } else if ("look" in d) {
      const [k, v] = (d.look ?? "").split("=");
      const mode = look.mode;
      if (k === "space") look.space = v as Look["space"];
      if (k === "font") look.font = v as Look["font"];
      if (k === "mode") look.mode = v as Look["mode"];
      if (k === "numbers") look.numbers = v === "true";
      write(KEYS.bookReader, look);
      applyLook();
      if (look.mode !== mode && reading()) void open(here.part, here.block, { history: "none" });
    }
  });
  slider.addEventListener("input", () => {
    progress.textContent = `${digits(slider.value)} / ${digits(book.parts)}`;
    slider.style.setProperty("--at", `${((Number(slider.value) - 1) / book.parts) * 100}%`);
  });
  slider.addEventListener("change", () => void open(Number(slider.value) - 1, 0, { history: "push" }));
  document.addEventListener(
    "keydown",
    (e) => {
      if (!reading() || openSheet() || playerOpen()) return;
      if ((e.target as Element).closest("input, textarea, select")) return;
      if (e.key === "ArrowLeft") step(1);
      if (e.key === "ArrowRight") step(-1);
      if (e.key === "Escape" && !actions.hidden) choose(null);
    },
    on,
  );

  // ---------------------------------------------------------------- the address
  /** Shows what the address asks for: the book's page, a place in it, or a search (#q=…). */
  function route() {
    const h = decodeURIComponent(location.hash.slice(1));
    const m = /^(\d+)(?:\.(\d+))?$/.exec(h);
    if (m) {
      void open(Number(m[1]) - 1, Number(m[2] ?? 1) - 1, { history: "none" });
      return;
    }
    const q = /^q=(.+)$/.exec(h);
    if (q) {
      const input = $<HTMLInputElement>("[data-q]");
      input.value = q[1] ?? "";
      history.replaceState(history.state, "", path);
      showSheet("search");
      ask();
      return;
    }
    if (reading()) leave(false);
  }
  addEventListener(
    "hashchange",
    () => {
      if (location.pathname === path && reading() && location.hash === "") leave(false);
    },
    on,
  );
  route();
}

document.addEventListener("astro:page-load", start);
