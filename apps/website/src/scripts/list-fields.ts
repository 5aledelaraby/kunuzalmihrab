/**
 * The long lists of the site's forms (surah, ayah, page, translation, subject…): each
 * <select data-pick-list> becomes a button that opens the list with its search box (list-panel.ts).
 * The list is called what the <select>'s aria-label says.
 */
import { ui } from "../lib/ui-text";
import { searchSelect } from "./list-panel";

export function listFields() {
  document.querySelectorAll<HTMLSelectElement>("select[data-pick-list]:not([hidden])").forEach((select) =>
    searchSelect(select, {
      whole: 7,
      words: {
        list: select.getAttribute("aria-label") ?? "",
        search: ui("common.findInList"),
        none: ui("search.none"),
        count: ui("search.results"),
      },
    }),
  );
}
