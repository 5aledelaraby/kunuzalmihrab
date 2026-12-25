import type { CatalogRecitation } from "../lib/catalog";
import { reciterGroups, reciterWords } from "../lib/reciter-list";
import { searchSelect } from "./list-panel";

/** The reciter field of a form (التسميع, the video maker): a press on the name opens the list with its
 *  search box. The <select> keeps the value for the page's script. */
export async function reciterField(select: HTMLSelectElement, keep: (r: CatalogRecitation) => boolean) {
  if (select.hidden) return;
  const groups = await reciterGroups(keep);
  if (select.isConnected && !select.hidden)
    searchSelect(select, { words: reciterWords(), groups: () => groups });
}
