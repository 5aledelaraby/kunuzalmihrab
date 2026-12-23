/**
 * Decoding the HTML entities in a piece of text, without a DOM and without reading text out of one.
 *
 * Quran Foundation returns user text (notes, bookmarks) entity-encoded. The names below are the
 * ones the site's own content actually carries — &quot; &#39; &amp; &lt; &gt; &#x27; — plus the few
 * that appear in user text (&nbsp; and the dashes and quotes). Numeric forms work in decimal
 * (&#1633;) and hex (&#x645;), with or without the closing semicolon, as a browser decodes them.
 * An entity this table does not know is left exactly as it came in, which is what a browser does
 * with an unknown name too.
 */

const NAMED: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: "\u00a0",
  ndash: "\u2013",
  mdash: "\u2014",
  hellip: "\u2026",
  lsquo: "\u2018",
  rsquo: "\u2019",
  ldquo: "\u201c",
  rdquo: "\u201d",
  middot: "\u00b7",
  laquo: "\u00ab",
  raquo: "\u00bb",
};

/** The names a browser also decodes without the closing semicolon. */
const LEGACY = ["amp", "lt", "gt", "quot", "nbsp"];

const isDigit = (c: string) => c >= "0" && c <= "9";
const isHex = (c: string) => /^[0-9A-Fa-f]$/.test(c);
const isNameChar = (c: string) => /^[A-Za-z0-9]$/.test(c);

export function decodeEntities(s: string): string {
  let out = "";
  let i = 0;
  while (i < s.length) {
    const amp = s.indexOf("&", i);
    if (amp === -1) {
      out += s.slice(i);
      break;
    }
    out += s.slice(i, amp);
    const j = amp + 1;

    if (s[j] === "#") {
      const hex = s[j + 1] === "x" || s[j + 1] === "X";
      let k = j + (hex ? 2 : 1);
      const start = k;
      while (k < s.length && (hex ? isHex(s[k]!) : isDigit(s[k]!))) k++;
      if (k === start) {
        out += "&";
        i = amp + 1;
        continue;
      }
      const code = parseInt(s.slice(start, k), hex ? 16 : 10);
      if (s[k] === ";") k++;
      // Zero and anything past Unicode come out as the replacement character, as a browser does.
      out += !code || code > 0x10ffff ? "\uFFFD" : String.fromCodePoint(code);
      i = k;
      continue;
    }

    let k = j;
    while (k < s.length && isNameChar(s[k]!)) k++;
    const name = s.slice(j, k);
    if (!name) {
      out += "&";
      i = amp + 1;
      continue;
    }
    const hasSemicolon = s[k] === ";";
    const lower = name.toLowerCase();
    if (hasSemicolon && lower in NAMED) {
      out += NAMED[lower];
      i = k + 1;
      continue;
    }
    // A browser also decodes the legacy names without a semicolon, even when more letters follow
    // ("&ampx" is "&x"), so the longest legacy prefix wins here too.
    let legacy = "";
    for (const candidate of LEGACY)
      if (lower.startsWith(candidate) && candidate.length > legacy.length) legacy = candidate;
    if (!hasSemicolon && legacy) {
      out += NAMED[legacy];
      i = amp + 1 + legacy.length;
      continue;
    }
    out += "&";
    i = amp + 1;
  }
  return out;
}
