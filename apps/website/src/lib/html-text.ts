/**
 * Turning a piece of HTML into its text, without a DOM.
 *
 * The removal is repeated until the string stops changing, so a fragment that is only half a tag
 * (or a tag inside a tag) cannot leave "<" or ">" behind — the single-pass version of this is the
 * bug CodeQL reports as js/incomplete-multi-character-sanitization. The result is only ever drawn
 * with textContent or canvas fillText, never parsed as HTML.
 */

/** The text of an HTML fragment: tags removed, and any bracket left over removed with them. */
export function textOfHtml(html: string): string {
  let out = html;
  for (;;) {
    const next = out.replace(/<[^>]*>/g, "").replace(/[<>]/g, "");
    if (next === out) return next;
    out = next;
  }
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
