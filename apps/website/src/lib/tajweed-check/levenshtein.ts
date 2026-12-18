/** Edit distance and edit blocks (like python-Levenshtein's distance and opcodes), on strings of symbols. */

export type Tag = "equal" | "replace" | "insert" | "delete";
export type Opcode = [Tag, number, number, number, number];

/** Number of single-symbol edits that turn a into b. */
export function distance(a: string, b: string): number {
  if (a === b) return 0;
  let prev = new Uint32Array(b.length + 1);
  let cur = new Uint32Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    cur[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= b.length; j++) {
      const sub = prev[j - 1]! + (ca === b.charCodeAt(j - 1) ? 0 : 1);
      cur[j] = Math.min(sub, prev[j]! + 1, cur[j - 1]! + 1);
    }
    [prev, cur] = [cur, prev];
  }
  return prev[b.length]!;
}

/** The blocks that turn a into b: equal runs, and replace / insert / delete blocks between them. */
export function opcodes(a: string, b: string): Opcode[] {
  const n = a.length;
  const m = b.length;
  const w = m + 1;
  const d = new Uint32Array((n + 1) * w);
  for (let j = 0; j <= m; j++) d[j] = j;
  for (let i = 1; i <= n; i++) {
    d[i * w] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= m; j++) {
      const sub = d[(i - 1) * w + j - 1]! + (ca === b.charCodeAt(j - 1) ? 0 : 1);
      d[i * w + j] = Math.min(sub, d[(i - 1) * w + j]! + 1, d[i * w + j - 1]! + 1);
    }
  }
  // Walk back from the end.
  const ops: [Tag, number, number][] = [];
  let i = n;
  let j = m;
  // Ties: a deletion first, then an insertion, a match, a replacement (the order that agrees best
  // with python-Levenshtein, which the rule engine was written against).
  const order = "dimr";
  while (i > 0 || j > 0) {
    const here = d[i * w + j]!;
    let done = false;
    for (const o of order) {
      if (o === "m" && i > 0 && j > 0 && a[i - 1] === b[j - 1] && d[(i - 1) * w + j - 1] === here) {
        ops.push(["equal", --i, --j]);
        done = true;
      } else if (
        o === "r" &&
        i > 0 &&
        j > 0 &&
        a[i - 1] !== b[j - 1] &&
        d[(i - 1) * w + j - 1]! + 1 === here
      ) {
        ops.push(["replace", --i, --j]);
        done = true;
      } else if (o === "d" && i > 0 && d[(i - 1) * w + j]! + 1 === here) {
        ops.push(["delete", --i, j]);
        done = true;
      } else if (o === "i" && j > 0 && d[i * w + j - 1]! + 1 === here) {
        ops.push(["insert", i, --j]);
        done = true;
      }
      if (done) break;
    }
  }
  ops.reverse();
  const out: Opcode[] = [];
  for (const [tag, x, y] of ops) {
    const last = out[out.length - 1];
    const di = tag === "insert" ? 0 : 1;
    const dj = tag === "delete" ? 0 : 1;
    if (last && last[0] === tag && last[2] === x && last[4] === y) {
      last[2] += di;
      last[4] += dj;
    } else out.push([tag, x, x + di, y, y + dj]);
  }
  return out;
}
