/**
 * Line-based diff (Myers / LCS) for comparing content versions in review.
 * Works on any text; for Quran editions use @mihrab/quran's verse-level comparison.
 */
export type DiffOp = { op: "equal" | "insert" | "delete"; text: string };

export function diffLines(a: string, b: string): DiffOp[] {
  const x = a.split("\n");
  const y = b.split("\n");
  const n = x.length;
  const m = y.length;
  // LCS table (versions are reviewed one item at a time, so O(n·m) is acceptable).
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      (lcs[i] as number[])[j] =
        x[i] === y[j]
          ? ((lcs[i + 1] as number[])[j + 1] as number) + 1
          : Math.max((lcs[i + 1] as number[])[j] as number, (lcs[i] as number[])[j + 1] as number);
  const out: DiffOp[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (x[i] === y[j]) {
      out.push({ op: "equal", text: x[i] as string });
      i++;
      j++;
    } else if (((lcs[i + 1] as number[])[j] as number) >= ((lcs[i] as number[])[j + 1] as number))
      out.push({ op: "delete", text: x[i++] as string });
    else out.push({ op: "insert", text: y[j++] as string });
  }
  while (i < n) out.push({ op: "delete", text: x[i++] as string });
  while (j < m) out.push({ op: "insert", text: y[j++] as string });
  return out;
}

export const hasChanges = (ops: DiffOp[]) => ops.some((o) => o.op !== "equal");
