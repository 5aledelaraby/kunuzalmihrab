/** A list of places where words were found, a few at a time, each with the words around it. */
import type { BookWords } from "../../lib/books/ui";
import { PAGE_MARK, plain } from "../../lib/books/format";
import { fold, matches } from "../../lib/books/words";
import type { Hit } from "./find";

interface Options {
  query: string;
  /** Only places with the words together, in this order. */
  phrase: boolean;
  terms: ReadonlySet<string>;
  words: BookWords;
  digits: (n: number | string) => string;
  page: (gid: number) => Promise<string[]>;
  /** What stands above a place: the chapter, or the book. */
  title: (gid: number, block: number) => string;
  pick?: (gid: number, block: number) => void;
  href: (gid: number, block: number) => string;
  /** Of the places shown together, those with the words side by side come first. */
  closest?: boolean;
  /** False once another search has begun. */
  live: () => boolean;
}

const BATCH = 10;
const squash = (s: string) =>
  fold(s)
    .replace(/[^\u0621-\u064a0-9]+/g, " ")
    .trim();

/** Where the most of the words stand close together, and how many: not the first «من» of a long paragraph. */
function closest(
  text: string,
  hits: readonly { start: number; end: number }[],
): { at: number; most: number } {
  let at = hits[0]?.start ?? 0;
  let most = 0;
  hits.forEach((h, i) => {
    const near = new Set<string>();
    for (let k = i; k < hits.length && (hits[k]?.end ?? 0) < h.start + 130; k++)
      near.add(fold(text.slice(hits[k]?.start, hits[k]?.end)));
    if (near.size > most) {
      most = near.size;
      at = h.start;
    }
  });
  return { at, most };
}

/** About 170 letters around the first words found, cut at spaces, with the words highlighted. */
export function snippet(text: string, terms: ReadonlySet<string>): DocumentFragment {
  const hits = matches(text, terms);
  const frag = document.createDocumentFragment();
  const { at } = closest(text, hits);
  let from = Math.max(0, at - 60);
  if (from > 0) from = text.indexOf(" ", from) + 1 || from;
  let to = Math.min(text.length, from + 190);
  if (to < text.length) to = text.lastIndexOf(" ", to) > at ? text.lastIndexOf(" ", to) : to;
  if (from > 0) frag.append("… ");
  let p = from;
  for (const h of hits) {
    if (h.start < from || h.end > to) continue;
    frag.append(text.slice(p, h.start));
    const m = document.createElement("mark");
    m.textContent = text.slice(h.start, h.end);
    frag.append(m);
    p = h.end;
  }
  frag.append(text.slice(p, to));
  if (to < text.length) frag.append(" …");
  return frag;
}

/** The block of a page that holds most of the words. */
function best(blocks: readonly string[], terms: ReadonlySet<string>, phrase: string): number {
  let at = -1;
  let most = 0;
  blocks.forEach((b, i) => {
    const text = plain(b);
    if (phrase && !` ${squash(text)} `.includes(` ${phrase} `)) return;
    const found = new Set(matches(text, terms).map((m) => fold(text.slice(m.start, m.end))));
    const score = phrase ? found.size + 100 : found.size;
    if (score > most) {
      most = score;
      at = i;
    }
  });
  return at;
}

export async function showHits(out: HTMLElement, hits: readonly Hit[], o: Options): Promise<void> {
  const phrase = o.phrase ? squash(o.query) : "";
  let n = 0;
  let shown = 0;
  const more = document.createElement("button");
  more.type = "button";
  more.className = "btn bk-more";
  more.textContent = o.words.more;
  const status = document.createElement("p");
  status.className = "muted";
  const step = async () => {
    more.remove();
    status.textContent = o.words.looking;
    out.append(status);
    const goal = shown + BATCH;
    // A phrase may stand on few of the pages that hold its words: look on a bounded number each time.
    const stop = Math.min(hits.length, n + (phrase ? 60 : BATCH));
    const rows: { a: HTMLElement; most: number }[] = [];
    while (n < stop && shown < goal) {
      const chunk = hits.slice(n, n + 5);
      n += chunk.length;
      const pages = await Promise.all(chunk.map((h) => o.page(h.gid)));
      if (!o.live()) return;
      chunk.forEach((h, i) => {
        const blocks = pages[i] ?? [];
        const block = best(blocks, o.terms, phrase);
        if (block < 0) return;
        shown++;
        const a = document.createElement("a");
        a.className = "bk-hit";
        a.href = o.href(h.gid, block);
        const head = document.createElement("strong");
        head.textContent = o.title(h.gid, block);
        const p = document.createElement("p");
        p.dir = "rtl";
        p.lang = "ar";
        const text = plain(blocks[block] ?? "");
        p.append(snippet(text, o.terms));
        const mark = [
          ...blocks
            .slice(0, block + 1)
            .join(" ")
            .matchAll(PAGE_MARK),
        ].pop();
        a.append(head, p);
        if (mark) {
          const s = document.createElement("span");
          s.className = "muted small";
          s.textContent = `${o.words.page} ${o.digits(mark[2] ?? "")}`;
          a.append(s);
        }
        const pick = o.pick;
        if (pick)
          a.addEventListener("click", (e) => {
            if (e.metaKey || e.ctrlKey) return;
            e.preventDefault();
            pick(h.gid, block);
          });
        if (o.closest) rows.push({ a, most: closest(text, matches(text, o.terms)).most });
        else out.insertBefore(a, status);
      });
    }
    rows.sort((x, y) => y.most - x.most);
    for (const { a } of rows) out.insertBefore(a, status);
    status.remove();
    if (n < hits.length) out.append(more);
    else if (shown === 0 && hits.length > 0) {
      status.textContent = o.words.none;
      out.append(status);
    }
  };
  more.onclick = () => void step();
  if (hits.length > 0) await step();
}
