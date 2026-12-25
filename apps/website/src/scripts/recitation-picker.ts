/**
 * Reciter picker on surah pages (components/ReciterPicker.astro). Lists the recitations that contain
 * this surah, those with ayah follow-along first, with a search box over them; the choice is remembered
 * (the player and the download buttons use it).
 * Changing it while something plays switches the voice and continues from the same ayah (the
 * player listens for RECITATION_EVENT); a choice made in the player updates this list too.
 */
import { reciterGroups, reciterWords } from "../lib/reciter-list";
import { KEYS, read, write } from "../lib/storage";
import { ListPanel } from "./list-panel";
import type { ListGroup } from "./search-list";

export const RECITATION_EVENT = "kunuz:recitation";
let picker: ListPanel | null = null;

async function init() {
  picker = null;
  const box = document.querySelector<HTMLDetailsElement>("details[data-recitation-picker]");
  if (!box) return;
  const surah = Number(box.dataset.surah);
  let groups: ListGroup[];
  try {
    groups = await reciterGroups((r) => r.surahs.includes(surah));
  } catch {
    return;
  }
  const first = groups[0]?.items[0];
  if (!box.isConnected || !first) return;
  const panel = new ListPanel(box, {
    words: reciterWords(),
    groups: () => groups,
    onPick: (value) => {
      const id = Number(value);
      write(KEYS.recitation, id);
      window.dispatchEvent(new CustomEvent(RECITATION_EVENT, { detail: id }));
    },
  });
  const chosen = String(read<number | null>(KEYS.recitation, null) ?? "");
  const fallback = box.dataset.defaultRecitation ?? "";
  panel.show([chosen, fallback].find((v) => panel.has(v)) ?? first.value);
  picker = panel;
  box.hidden = false;
}

document.addEventListener("astro:page-load", () => void init());
window.addEventListener(RECITATION_EVENT, (e) => {
  const id = String((e as CustomEvent<number>).detail);
  if (picker?.has(id)) picker.show(id);
});
