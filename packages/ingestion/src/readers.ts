import { XMLParser } from "fast-xml-parser";

/** A raw record with its position in the input, for error reports. */
export interface RawRecord {
  raw: unknown;
  /** 1-based line (JSONL/CSV) or index (JSON/XML). */
  at: number;
}
export interface ReadError {
  at: number;
  message: string;
}

/** JSON document: a top-level array, or an array found at `path` ("a.b.c"). */
export function* readJson(text: string, path?: string): Generator<RawRecord> {
  let doc: unknown = JSON.parse(text);
  for (const part of path ? path.split(".") : []) doc = (doc as Record<string, unknown> | null)?.[part];
  if (!Array.isArray(doc)) throw new Error(`JSON at "${path ?? "<root>"}" is not an array`);
  let i = 0;
  for (const raw of doc) yield { raw, at: ++i };
}

/** JSON Lines from any line source (a file stream or a string). Bad lines become errors, not crashes. */
export async function* readJsonl(
  lines: AsyncIterable<string> | Iterable<string>,
  errors: ReadError[],
): AsyncGenerator<RawRecord> {
  let n = 0;
  for await (const line of lines) {
    n++;
    const t = line.trim();
    if (!t) continue;
    try {
      yield { raw: JSON.parse(t), at: n };
    } catch (err) {
      errors.push({ at: n, message: `invalid JSON: ${(err as Error).message}` });
    }
  }
}

/** RFC 4180 CSV: quoted fields, escaped quotes, embedded newlines, CRLF. First row is the header. */
export function* readCsv(text: string, opts: { delimiter?: string } = {}): Generator<RawRecord> {
  const d = opts.delimiter ?? ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text; // strip BOM
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === d) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (quoted) throw new Error("unterminated quoted field");
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...body] = rows.filter((r) => !(r.length === 1 && r[0] === ""));
  if (!header) return;
  let at = 1;
  for (const r of body) {
    at++;
    if (r.length !== header.length)
      throw new Error(`row ${at} has ${r.length} fields, header has ${header.length}`);
    yield { raw: Object.fromEntries(header.map((h, i) => [h.trim(), r[i]])), at };
  }
}

/** XML: records are the elements at `recordPath` ("root.item"). Attributes become "@_name" keys. */
export function* readXml(text: string, recordPath: string): Generator<RawRecord> {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    parseTagValue: false,
    trimValues: true,
  });
  let doc: unknown = parser.parse(text);
  for (const part of recordPath.split(".")) doc = (doc as Record<string, unknown> | null)?.[part];
  if (doc === undefined) return;
  const list = Array.isArray(doc) ? doc : [doc];
  let i = 0;
  for (const raw of list) yield { raw, at: ++i };
}
