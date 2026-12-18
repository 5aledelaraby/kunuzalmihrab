/**
 * The mushaf page (components/MushafPage.astro) on the current page that holds an ayah, if any.
 * Each page carries its ayah range as surah × 1000 + ayah in data-from / data-to.
 */
export function mushafBoxOf(surah: number, ayah: number): HTMLElement | null {
  const k = surah * 1000 + ayah;
  for (const b of document.querySelectorAll<HTMLElement>("[data-mushaf][data-from]"))
    if (Number(b.dataset.from) <= k && k <= Number(b.dataset.to)) return b;
  return null;
}

/** Opens the mushaf view at an ayah (scripts/mushaf.ts does the work). */
export const OPEN_MUSHAF = "kunuz:open-mushaf";
