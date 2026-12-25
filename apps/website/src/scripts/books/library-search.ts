/** Search inside all the books: the words' places, by book and subject, with links that open each place. */
import type { BookWords } from "../../lib/books/ui";
import { fold } from "../../lib/books/words";
import { catalog, type Catalog, type Listed } from "./catalog";
import { find, type Hit, type Range } from "./find";
import { showHits } from "./results";
import { pageAt } from "./store";

type Words = BookWords & { allBooks: string; inBooks: string };

function start() {
  const root = document.querySelector<HTMLElement>("[data-library-search]");
  if (!root) return;
  const L = JSON.parse(root.dataset.words ?? "{}") as Words;
  const locale = root.dataset.locale ?? "ar";
  const v = root.dataset.v ?? "";
  const tv = root.dataset.tv ?? "1";
  const digits = (n: number | string) =>
    locale === "ar" ? String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d) : String(n);
  const $ = <T extends HTMLElement>(q: string) => {
    const e = root.querySelector<T>(q);
    if (!e) throw new Error(`search page: ${q} is missing`);
    return e;
  };
  const form = $<HTMLFormElement>("[data-form]");
  const input = form.elements.namedItem("q") as HTMLInputElement;
  const phrase = form.elements.namedItem("phrase") as HTMLInputElement;
  const where = form.elements.namedItem("in") as HTMLSelectElement;
  const count = $("[data-count]");
  const chips = $("[data-books]");
  const out = $("[data-results]");

  /** The pages to look in: every book, or a subject's. Page numbers between them are of replaced copies. */
  const rangesOf = (c: Catalog, subject: string) => {
    const out: Range[] = [];
    for (const b of c.books) {
      if (subject && b.subject !== subject) continue;
      const last = out[out.length - 1];
      if (last?.to === b.base) last.to += b.parts;
      else out.push({ from: b.base, to: b.base + b.parts });
    }
    return out;
  };
  const bookAt = (c: Catalog, gid: number): Listed | undefined => {
    let lo = 0;
    let hi = c.books.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if ((c.books[mid]?.base ?? 0) <= gid) lo = mid;
      else hi = mid - 1;
    }
    return c.books[lo];
  };

  let asked = 0;
  async function search(push: boolean) {
    const mine = ++asked;
    const live = () => mine === asked;
    const q = input.value.trim();
    out.replaceChildren();
    chips.replaceChildren();
    $("[data-examples]").hidden = q.length > 0;
    const url = new URL(location.href);
    url.search = "";
    if (q) url.searchParams.set("q", q);
    if (phrase.checked) url.searchParams.set("phrase", "1");
    if (where.value) url.searchParams.set("in", where.value);
    if (push && url.href !== location.href) history.replaceState(history.state, "", url);
    if (fold(q).replace(/[^\u0621-\u064a]/g, "").length < 2) {
      count.textContent = "";
      return;
    }
    count.textContent = L.looking;
    try {
      const c = await catalog(v);
      const packs = c.starts.map((s, i): [number, number] => [i, s]);
      const found = await find(q, rangesOf(c, where.value), c.stop, v);
      if (!live()) return;
      const by = new Map<string, { book: Listed; hits: Hit[] }>();
      for (const h of found.hits) {
        const book = bookAt(c, h.gid);
        if (!book) continue;
        const e = by.get(book.slug) ?? { book, hits: [] };
        e.hits.push(h);
        by.set(book.slug, e);
      }
      count.textContent =
        found.hits.length === 0
          ? L.none
          : found.some
            ? L.foundSome.replace("{n}", digits(found.hits.length))
            : phrase.checked
              ? ""
              : L.inBooks.replace("{n}", digits(found.hits.length)).replace("{b}", digits(by.size));
      const show = (hits: Hit[]) =>
        showHits(out, hits, {
          query: q,
          phrase: phrase.checked && !found.some,
          terms: found.terms,
          words: L,
          closest: true,
          digits,
          page: (gid) => pageAt(gid, packs, tv),
          title: (gid) => {
            const b = bookAt(c, gid);
            return b ? (locale === "ar" ? `${b.ar} · ${b.author.ar}` : `${b.en} · ${b.author.en}`) : "";
          },
          href: (gid, block) => {
            const b = bookAt(c, gid);
            return `/${locale}/books/${b?.slug ?? ""}#${gid - (b?.base ?? 0) + 1}${block > 0 ? `.${block + 1}` : ""}`;
          },
          live,
        });
      // The books with the most places, to look at one at a time.
      const top = [...by.values()].sort((a, b) => b.hits.length - a.hits.length).slice(0, 14);
      if (top.length > 1) {
        const chip = (label: string, hits: Hit[], pressed: boolean) => {
          const b = document.createElement("button");
          b.type = "button";
          b.textContent = label;
          b.setAttribute("aria-pressed", String(pressed));
          b.onclick = () => {
            chips.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
            out.replaceChildren();
            void show(hits);
          };
          return b;
        };
        chips.append(
          chip(L.allBooks, found.hits, true),
          ...top.map(({ book, hits }) =>
            chip(
              `${locale === "ar" ? book.ar : book.en}${phrase.checked ? "" : ` (${digits(hits.length)})`}`,
              hits,
              false,
            ),
          ),
        );
      }
      await show(found.hits);
    } catch (err) {
      if (!live()) return;
      console.warn("[kunuz-al-mihrab] search in the books failed", err);
      count.textContent = L.failed;
    }
  }

  let typing = 0;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    window.clearTimeout(typing);
    input.blur();
    void search(true);
  });
  form.addEventListener("input", () => {
    window.clearTimeout(typing);
    typing = window.setTimeout(() => void search(true), 450);
  });
  $("[data-examples]").addEventListener("click", (e) => {
    const b = (e.target as Element).closest("button");
    if (!b) return;
    input.value = b.textContent ?? "";
    void search(true);
  });
  const asks = new URLSearchParams(location.search);
  input.value = asks.get("q") ?? "";
  phrase.checked = asks.get("phrase") === "1";
  where.value = asks.get("in") ?? "";
  if (input.value) void search(false);
}

document.addEventListener("astro:page-load", start);
