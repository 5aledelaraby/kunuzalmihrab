/** The library's front page: finding a book by its name, and what the reader left open. */
import { fold } from "../../lib/books/words";
import { KEYS, read, type BookMark, type BookPlace } from "../../lib/storage";
import { catalog, type Listed } from "./catalog";

function start() {
  const root = document.querySelector<HTMLElement>("[data-shelf]");
  if (!root) return;
  const to = root.dataset.to ?? "ar";
  const words = JSON.parse(root.dataset.words ?? "{}") as { none: string };
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = "") => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };
  const arabic = <T extends HTMLElement>(e: T) => {
    e.lang = "ar";
    e.dir = "rtl";
    return e;
  };
  const at = (p: { part: number; block: number }) => `#${p.part + 1}${p.block > 0 ? `.${p.block + 1}` : ""}`;

  // Where each book was left.
  const places = read<BookPlace[]>(KEYS.books, []).slice(0, 8);
  const list = root.querySelector<HTMLElement>("[data-places]");
  if (list && places.length > 0) {
    list.replaceChildren(
      ...places.map((p) => {
        const a = make("a", "bk-place");
        a.href = `/${to}/books/${p.slug}${at(p)}`;
        const bar = make("span", "bk-bar");
        bar.style.setProperty("--at", `${Math.round(p.at01 * 100)}%`);
        a.append(
          arabic(make("strong", "", p.title)),
          arabic(make("span", "muted small", p.chapter ?? "")),
          bar,
        );
        return a;
      }),
    );
    list.closest("section")!.hidden = false;
  }
  const marks = read<BookMark[]>(KEYS.bookMarks, []).slice(0, 30);
  const ul = root.querySelector<HTMLElement>("[data-marks]");
  if (ul && marks.length > 0) {
    ul.replaceChildren(
      ...marks.map((m) => {
        const li = make("li", "bk-mark");
        const a = make("a");
        a.href = `/${to}/books/${m.slug}${at(m)}`;
        a.append(arabic(make("strong", "", m.title)), arabic(make("span", "muted small", m.words)));
        li.append(a);
        return li;
      }),
    );
    ul.closest("section")!.hidden = false;
  }

  // Finding a book by its title or author.
  const form = root.querySelector<HTMLFormElement>("[data-find]");
  const out = root.querySelector<HTMLElement>("[data-found]");
  const input = form?.querySelector("input");
  if (!form || !out || !input) return;
  const easy = (s: string) =>
    fold(s.toLowerCase())
      .normalize("NFD")
      .replace(/[\u0300-\u036f'’ʿʾ-]/g, "");
  let index: { book: Listed; text: string }[] | null = null;
  let asked = 0;
  const look = async () => {
    const mine = ++asked;
    const q = easy(input.value.trim());
    if (q.length < 2) {
      out.replaceChildren();
      return;
    }
    try {
      index ??= (await catalog(root.dataset.v ?? "")).books.map((book) => ({
        book,
        text: easy(`${book.ar} ${book.en} ${book.author.ar} ${book.author.en}`),
      }));
    } catch (err) {
      console.warn("[kunuz-al-mihrab] the list of books is unavailable", err);
      return;
    }
    if (mine !== asked) return;
    const parts = q.split(/\s+/);
    const found = index
      .filter((x) => parts.every((w) => x.text.includes(w)))
      .sort((a, b) => Number(easy(b.book.ar).startsWith(q)) - Number(easy(a.book.ar).startsWith(q)))
      .slice(0, 12);
    if (found.length === 0) {
      out.replaceChildren(make("p", "muted", words.none));
      return;
    }
    out.replaceChildren(
      ...found.map(({ book }) => {
        const a = make("a", "bk-found-a");
        a.href = `/${to}/books/${book.slug}`;
        a.append(
          to === "ar" ? make("strong", "", book.ar) : make("strong", "", book.en),
          make("span", "muted small", to === "ar" ? book.author.ar : book.author.en),
        );
        return a;
      }),
    );
  };
  let typing = 0;
  input.addEventListener("focus", () => void catalog(root.dataset.v ?? "").catch(() => undefined), {
    once: true,
  });
  input.addEventListener("input", () => {
    window.clearTimeout(typing);
    typing = window.setTimeout(() => void look(), 140);
  });
}

document.addEventListener("astro:page-load", start);
