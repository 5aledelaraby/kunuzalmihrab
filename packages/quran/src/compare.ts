/**
 * Verse-by-verse comparison of two Quran editions (or two versions of one edition).
 * Reports verses missing on either side and, for changed verses, the first differing
 * code point with surrounding context — enough for a reviewer to see exactly what changed.
 */
export interface VerseDifference {
  key: string;
  /** Index of the first differing code point. */
  at: number;
  a: string;
  b: string;
  /** Code points around the difference, as hex, for invisible marks. */
  codepointsA: string[];
  codepointsB: string[];
}

export interface EditionComparison {
  identical: boolean;
  compared: number;
  onlyInA: string[];
  onlyInB: string[];
  changed: VerseDifference[];
}

const hex = (s: string) =>
  [...s].map((c) => `U+${(c.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, "0")}`);

export function compareEditions(
  a: ReadonlyMap<string, string>,
  b: ReadonlyMap<string, string>,
  context = 6,
): EditionComparison {
  const onlyInA = [...a.keys()].filter((k) => !b.has(k));
  const onlyInB = [...b.keys()].filter((k) => !a.has(k));
  const changed: VerseDifference[] = [];
  let compared = 0;
  for (const [key, ta] of a) {
    const tb = b.get(key);
    if (tb === undefined) continue;
    compared++;
    if (ta === tb) continue;
    const ca = [...ta];
    const cb = [...tb];
    let i = 0;
    while (i < ca.length && i < cb.length && ca[i] === cb[i]) i++;
    const from = Math.max(0, i - context);
    const sa = ca.slice(from, i + context).join("");
    const sb = cb.slice(from, i + context).join("");
    changed.push({
      key,
      at: i,
      a: sa,
      b: sb,
      codepointsA: hex(ca.slice(i, i + 3).join("")),
      codepointsB: hex(cb.slice(i, i + 3).join("")),
    });
  }
  return {
    identical: onlyInA.length === 0 && onlyInB.length === 0 && changed.length === 0,
    compared,
    onlyInA,
    onlyInB,
    changed,
  };
}
