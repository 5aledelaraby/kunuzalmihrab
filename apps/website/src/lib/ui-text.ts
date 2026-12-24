import type { MessageKey } from "@mihrab/i18n";

/**
 * Words for scripts that build small pieces of the page. The page prints the ones its scripts need, in
 * its own language (components/UiText.astro), so a script never carries a list of 19 languages.
 */
let from: Element | null = null;
let words: Partial<Record<MessageKey, string>> = {};

export function ui(key: MessageKey, vars: Record<string, string | number> = {}): string {
  const here = document.querySelector("[data-ui-text]");
  if (here !== from) {
    from = here;
    words = here ? (JSON.parse(here.textContent || "{}") as typeof words) : {};
  }
  return (words[key] ?? "").replace(/\{(\w+)\}/g, (hole, name: string) => String(vars[name] ?? hole));
}

/** A number in the page's language (Arabic-Indic digits in Arabic), without thousands separators. */
export function uiNumber(value: number, options: Intl.NumberFormatOptions = {}): string {
  const lang = document.documentElement.lang || "ar";
  return new Intl.NumberFormat(lang === "ar" ? "ar-EG-u-nu-arab" : lang, {
    useGrouping: false,
    ...options,
  }).format(value);
}
