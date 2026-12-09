import { tokenize } from "./arabic";

export type MatchMode = "all" | "phrase" | "prefix";

export const MAX_QUERY_LENGTH = 200;
export const MAX_TOKENS = 12;

/**
 * Build a safe SQLite FTS5 MATCH expression from user input.
 * Every token is normalized and double-quoted, so FTS5 operators typed by users
 * (AND, OR, NEAR, *, :, ^, parentheses) are treated as plain text.
 * Returns null when nothing searchable remains.
 */
export function buildFtsQuery(input: string, mode: MatchMode = "prefix"): string | null {
  const tokens = tokenize(input.slice(0, MAX_QUERY_LENGTH))
    .map((t) => t.replace(/"/g, ""))
    .filter((t) => t.length > 0)
    .slice(0, MAX_TOKENS);
  if (tokens.length === 0) return null;
  if (mode === "phrase") return `"${tokens.join(" ")}"`;
  if (mode === "all") return tokens.map((t) => `"${t}"`).join(" ");
  // prefix: every token must match; the last one may be incomplete (search-as-you-type).
  return tokens.map((t, i) => (i === tokens.length - 1 && t.length >= 2 ? `"${t}"*` : `"${t}"`)).join(" ");
}
