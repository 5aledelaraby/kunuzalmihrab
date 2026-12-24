/**
 * The passage text of the live recitation and of «اكشف بالضغط»: one element per word, either in
 * plain lines (an ayah per line) or in the look of the Madani Mushaf (its printed lines and its
 * own drawing of each word, see mushaf-layout.ts). Words keep their place (`a` ayah, `w` word) in
 * `data-a`/`data-w`, so the views work the same in both looks.
 */
import { splitFirst, type HideOptions, type HidePattern } from "./hide";
import { endEl, mushafRows, mushafWords } from "./mushaf-layout";
import type { Ctx } from "./ui";
import { tx } from "./tx";

/** The hiding options chosen in the test options (live recitation and «اكشف بالضغط»). */
export function hideOptions(
  c: Ctx,
  seed: number,
): HideOptions & { style: string; numbers: boolean; hint: boolean } {
  return {
    pattern: (c.chip("hpat") || "all") as HidePattern,
    percent: Number(c.chip("hpct")) || 30,
    seed,
    style: c.chip("hstyle") || "blank",
    numbers: !c.$<HTMLInputElement>("[data-hide-numbers]").checked,
    hint: c.$<HTMLInputElement>("[data-hint-first]").checked,
  };
}

/** Makes a word's element: for «letter», its first letter and the rest apart. */
export function wordEl(c: Ctx, text: string, letter: boolean): HTMLElement {
  const span = c.el("span", "hz-w");
  if (letter) {
    const [f, r] = splitFirst(text);
    span.append(c.el("span", "hz-f", f), c.el("span", "hz-r", r));
  } else span.textContent = text;
  return span;
}

/** The class of a hidden word, by style and pattern. */
export const hiddenClass = (pattern: HidePattern, style: string) =>
  pattern === "letter" ? "is-letter" : style === "shadow" ? "is-shadow" : "is-masked";

export interface PWord {
  a: number;
  w: number;
  text: string;
  el: HTMLElement;
  hidden: boolean;
}

/**
 * Fills `box` with these ayahs; returns their words in order. The texts take a moment to come: when
 * `still` says that something else was opened meanwhile, the box is left alone (null).
 */
export async function buildPassage(
  c: Ctx,
  box: HTMLElement,
  keys: string[],
  letter: boolean,
  still: () => boolean = () => true,
): Promise<{ words: PWord[]; ends: HTMLElement[]; mushaf: boolean } | null> {
  const { ar } = c;
  const words: PWord[] = [];
  const ends: HTMLElement[] = [];
  const items: { words: HTMLElement[]; end: HTMLElement; surah: number }[] = [];
  const texts: string[][] = [];
  for (let a = 0; a < keys.length; a++) {
    const key = keys[a]!;
    const [s, n] = c.split(key);
    const ws = await c.wordsOf(key);
    texts.push(ws);
    const els = ws.map((text, k) => {
      const el = wordEl(c, text, letter);
      el.dataset.a = String(a);
      el.dataset.w = String(k + 1);
      words.push({ a, w: k + 1, text, el, hidden: false });
      return el;
    });
    const end = endEl(n, null);
    end.dataset.a = String(a);
    ends.push(end);
    items.push({ words: els, end, surah: s });
  }
  const head = (s: number) =>
    c.el("p", "hz-sep-line", ar ? `سورة ${c.surahName(s)}` : tx("Surah {0}", c.surahName(s)));
  // «All but the first letter» splits each word, which the mushaf's drawing of a word cannot: it
  // stays in plain lines, in the same Uthmani script.
  const look = c.chip("look") || "mushaf";
  const layout = look === "mushaf" && !letter ? await mushafWords(keys, texts) : null;
  if (!still()) return null;
  box.classList.toggle("hz-mushaf", !!layout);
  if (layout) {
    // The end signs take the mushaf's drawing too.
    layout.forEach((l, a) => {
      if (l.end) {
        const e = endEl(c.split(keys[a]!)[1], l.end);
        e.dataset.a = String(a);
        items[a]!.end = e;
        ends[a] = e;
      }
    });
    const sep = (p: number) => c.el("p", "hz-page-sep", ar ? `صفحة ${c.num(p)}` : tx("Page {0}", p));
    box.replaceChildren(...mushafRows(items, layout, sep, head));
    return { words, ends, mushaf: true };
  }
  const nodes: HTMLElement[] = [];
  let last = 0;
  items.forEach((it, a) => {
    if (it.surah !== last) {
      nodes.push(head(it.surah));
      last = it.surah;
    }
    const line = c.el("p", "hz-ayah-line");
    line.dataset.a = String(a);
    for (const el of it.words) line.append(el, " ");
    line.append(it.end);
    nodes.push(line);
  });
  box.replaceChildren(...nodes);
  return { words, ends, mushaf: false };
}
