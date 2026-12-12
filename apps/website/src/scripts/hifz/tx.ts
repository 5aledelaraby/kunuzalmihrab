/**
 * The memorization page in the page's language: English text from the scripts is looked up in the
 * language's dictionary (lib/hifz-tr, sent with the page data); «{0}», «{1}»… are filled in order.
 * Arabic text is written in place; English shows when a language has no dictionary or no entry.
 */
let dict: Record<string, string> | null = null;
function load(): Record<string, string> {
  if (dict) return dict;
  try {
    const d = JSON.parse(document.getElementById("hifz-data")?.textContent ?? "{}") as {
      tr?: Record<string, string>;
    };
    dict = d.tr ?? {};
  } catch {
    dict = {};
  }
  return dict;
}

export function tx(en: string, ...v: unknown[]): string {
  const s = load()[en] ?? en;
  return v.length ? s.replace(/\{(\d+)\}/g, (_, i: string) => String(v[Number(i)] ?? "")) : s;
}
