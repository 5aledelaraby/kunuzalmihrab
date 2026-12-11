/**
 * The memorization page in the look of the Madani Mushaf (مصحف المدينة): each word drawn with
 * Quran Foundation's QCF font of its page and set on its printed line (lib/qcf.ts, as in the
 * site's mushaf view). The page's own word elements are kept (hiding, colours and taps work the
 * same); only their glyphs and their arrangement into mushaf lines change. When the service or a
 * font is unavailable, the ordinary text stays.
 */
import { chapterVerses, pageFont } from "../../lib/qcf";
import { plainWord } from "./align";

export interface MWord {
  code: string;
  text: string;
  page: number;
  line: number;
}
export interface MAyah {
  /** One entry per word of the page's own split (glyph only when the split is the same). */
  words: MWord[];
  glyphs: boolean;
  end: MWord | null;
}

const chunks = new Map<string, Promise<Map<string, { words: MWord[]; end: MWord | null }> | null>>();
function chunk(s: number, n: number) {
  const k = `${s}/${n}`;
  if (!chunks.has(k))
    chunks.set(
      k,
      chapterVerses(s, n)
        .then((vs) => {
          const m = new Map<string, { words: MWord[]; end: MWord | null }>();
          for (const v of vs) {
            const ws = v.words.filter((w) => w.char_type_name === "word");
            const e = v.words.find((w) => w.char_type_name === "end");
            const mw = (w: (typeof v.words)[number]): MWord => ({
              code: w.code_v2,
              text: w.text_qpc_hafs,
              page: w.page_number,
              line: w.line_number,
            });
            m.set(v.verse_key, { words: ws.map(mw), end: e ? mw(e) : null });
          }
          return m;
        })
        .catch(() => null),
    );
  return chunks.get(k)!;
}

/**
 * The Madani words of these ayahs, matched with the page's words (`ours`, as displayed). Null when
 * the service cannot be reached.
 */
export async function mushafWords(keys: string[], ours: string[][]): Promise<MAyah[] | null> {
  const out: MAyah[] = [];
  for (let i = 0; i < keys.length; i++) {
    const [s, a] = keys[i]!.split(":").map(Number) as [number, number];
    const m = await chunk(s, Math.ceil(a / 50));
    const q = m?.get(keys[i]!);
    if (!q || !q.words.length) return null;
    const mine = ours[i]!;
    if (q.words.length === mine.length) {
      out.push({ words: q.words, glyphs: true, end: q.end });
      continue;
    }
    // Split differently (بَعْدَ مَا / بَعْدَمَا): each word takes the line of the printed word holding it.
    const qp = q.words.map((w) => plainWord(w.text));
    const words: MWord[] = [];
    let k = 0;
    let used = 0;
    for (const w of mine) {
      const p = plainWord(w);
      while (k < qp.length - 1 && used >= qp[k]!.length) {
        k++;
        used = 0;
      }
      words.push({ ...q.words[k]!, code: "", text: w });
      used += p.length;
    }
    out.push({ words, glyphs: false, end: q.end });
  }
  return out;
}

/** Draws a word with its page's glyph once that page's font is in. */
export function useGlyph(el: HTMLElement, w: MWord) {
  if (!w.code) return;
  void pageFont(w.page).then((ok) => {
    if (!ok) return;
    el.dataset.text = el.textContent ?? "";
    el.textContent = w.code;
    el.style.fontFamily = `qcf-p${w.page}, UthmanicHafs, serif`;
    el.classList.add("hz-qcf");
  });
}

/** The ayah-end sign in the mushaf's own drawing. */
export function endEl(n: number, end: MWord | null): HTMLElement {
  const e = document.createElement("span");
  e.className = "hz-end";
  e.textContent = `﴿${n.toLocaleString("ar-EG")}﴾`;
  if (end) useGlyph(e, end);
  return e;
}

/**
 * Arranges word elements into the mushaf's lines. `items` are, per ayah, its word elements and its
 * end sign; `layout` the Madani words of each ayah. A line also holding words outside the passage,
 * or ending a surah, is centred rather than spread, as in print.
 */
export function mushafRows(
  items: { words: HTMLElement[]; end: HTMLElement; surah: number }[],
  layout: MAyah[],
  sep: (page: number) => HTMLElement,
  surahHead: (surah: number) => HTMLElement,
): HTMLElement[] {
  const rows = new Map<string, HTMLElement>();
  const out: HTMLElement[] = [];
  let page = 0;
  let surah = 0;
  const tail = { el: null as HTMLElement | null };
  const rowFor = (w: MWord) => {
    const id = `${w.page}:${w.line}`;
    let r = rows.get(id);
    if (!r) {
      if (page && w.page !== page) out.push(sep(w.page));
      page = w.page;
      r = document.createElement("div");
      r.className = "mushaf-line hz-mline";
      rows.set(id, r);
      out.push(r);
    }
    return r;
  };
  items.forEach((it, i) => {
    const lay = layout[i]!;
    if (it.surah !== surah) {
      // A surah's last line is centred, as in print.
      tail.el?.classList.add("is-short");
      out.push(surahHead(it.surah));
      surah = it.surah;
    }
    it.words.forEach((el, k) => {
      const w = lay.words[k]!;
      tail.el = rowFor(w);
      tail.el.append(el);
      if (lay.glyphs) useGlyph(el, w);
    });
    const lw = lay.words[lay.words.length - 1];
    if (lw) {
      tail.el = rowFor(lay.end ?? lw);
      tail.el.append(it.end);
    }
  });
  tail.el?.classList.add("is-short");
  // A line only partly in the passage is centred rather than spread across the page.
  for (const r of rows.values()) if (r.querySelectorAll(".hz-w").length < 6) r.classList.add("is-short");
  return out;
}
