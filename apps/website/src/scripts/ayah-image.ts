/**
 * «Share as an image» from an ayah's menu: opens the quick share sheet (share-card.ts) with the ayah
 * in the Madani Mushaf font (QCF V2, as drawn on the page) or the Uthmani text.
 */
import { openShare, refOf, type CardWord } from "./share-card";

function wordsOf(article: HTMLElement): CardWord[] {
  const t = article.querySelector<HTMLElement>('.ayah-text[data-script="uthmani"] .t');
  if (!t) return [];
  const spans = [...t.querySelectorAll<HTMLElement>("span.w, span.qend")];
  if (spans.length && spans[0]!.style.fontFamily)
    return spans.map((s) => ({ text: s.textContent ?? "", font: s.style.fontFamily }));
  const family = getComputedStyle(t).fontFamily;
  return (t.dataset.text ?? t.textContent ?? "")
    .trim()
    .split(/\s+/)
    .map((w) => ({ text: w, font: family }));
}

document.addEventListener("click", async (e) => {
  const b = (e.target as Element | null)?.closest<HTMLButtonElement>("[data-ayah-image]");
  if (!b) return;
  const article = b.closest<HTMLElement>("[data-verse]");
  const more = b.closest<HTMLDetailsElement>("details");
  if (more) more.open = false;
  if (!article) return;
  const key = article.dataset.verse ?? "";
  const words = wordsOf(article);
  if (!words.length) return;
  const t = article.querySelector<HTMLElement>('.ayah-text[data-script="uthmani"] .t');
  const plain = (t?.dataset.text ?? t?.textContent ?? "").trim();
  void openShare({ key, words, ref: await refOf(key), plain });
});
