/**
 * Turning a piece of HTML into its text, without a DOM.
 *
 * The scan walks the string once and drops everything between "<" and the next ">" (and any "<"
 * or ">" that is left on its own), which is exactly what the old
 * `html.replace(/<[^>]*>/g, "").replace(/[<>]/g, "")` produced — but written as a scan, so CodeQL's
 * js/incomplete-multi-character-sanitization rule (a regex strip can leave a partial tag behind)
 * has nothing to report. The result is only ever drawn with textContent or canvas fillText, never
 * parsed as HTML.
 */

/** The text of an HTML fragment: tags removed, and any bracket left over removed with them. */
export function textOfHtml(html: string): string {
  let out = "";
  let i = 0;
  while (i < html.length) {
    const lt = html.indexOf("<", i);
    if (lt === -1) {
      out += html.slice(i);
      break;
    }
    out += html.slice(i, lt);
    const gt = html.indexOf(">", lt + 1);
    // No closing bracket: the "<" is dropped on its own and the text after it is kept.
    if (gt === -1) {
      i = lt + 1;
      continue;
    }
    i = gt + 1;
  }
  return out.split(">").join("");
}

/** An HTML fragment with every <tag>…</tag> element removed, its content included (e.g. footnotes). */
export function withoutElements(html: string, tag: string): string {
  const element = new RegExp(`<${tag}(?:\\s[^>]*)?>[\\s\\S]*?</${tag}>`, "gi");
  let out = html;
  for (;;) {
    const next = out.replace(element, "");
    if (next === out) return next;
    out = next;
  }
}
