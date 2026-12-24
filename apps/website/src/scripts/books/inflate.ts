/**
 * Unpacks gzip in browsers that cannot do it themselves (before Safari 16.4 and Chrome 80).
 * The DEFLATE format is RFC 1951; checksums are not verified.
 */
const LENS = [
  3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195,
  227, 258,
];
const LEXT = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DISTS = [
  1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097,
  6145, 8193, 12289, 16385, 24577,
];
const DEXT = [
  0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13,
];
const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

interface Code {
  count: Uint16Array;
  symbol: Uint16Array;
}
function code(lengths: ArrayLike<number>): Code {
  const count = new Uint16Array(16);
  for (let i = 0; i < lengths.length; i++) count[lengths[i] ?? 0]!++;
  count[0] = 0;
  const offs = new Uint16Array(16);
  for (let i = 1; i < 16; i++) offs[i] = (offs[i - 1] ?? 0) + (count[i - 1] ?? 0);
  const symbol = new Uint16Array(lengths.length);
  for (let i = 0; i < lengths.length; i++) if (lengths[i]) symbol[offs[lengths[i] ?? 0]!++] = i;
  return { count, symbol };
}

export function inflateGzip(src: Uint8Array): ArrayBuffer {
  const flags = src[3] ?? 0;
  let p = 10;
  if (flags & 4) p += 2 + (src[p] ?? 0) + (src[p + 1] ?? 0) * 256;
  for (const f of [8, 16]) if (flags & f) while (src[p++]);
  if (flags & 2) p += 2;
  const n = src.length;
  const size =
    (src[n - 4] ?? 0) + (src[n - 3] ?? 0) * 256 + (src[n - 2] ?? 0) * 65536 + (src[n - 1] ?? 0) * 16777216;
  const out = new Uint8Array(size);
  let at = 0;
  let hold = 0;
  let held = 0;
  const bits = (want: number) => {
    while (held < want) {
      hold |= (src[p++] ?? 0) << held;
      held += 8;
    }
    const v = hold & ((1 << want) - 1);
    hold >>>= want;
    held -= want;
    return v;
  };
  const next = (h: Code) => {
    let c = 0;
    let first = 0;
    let index = 0;
    for (let len = 1; len < 16; len++) {
      c |= bits(1);
      const count = h.count[len] ?? 0;
      if (c - count < first) return h.symbol[index + (c - first)] ?? 0;
      index += count;
      first = (first + count) << 1;
      c <<= 1;
    }
    throw new Error("bad gzip data");
  };
  let last = 0;
  while (!last) {
    last = bits(1);
    const type = bits(2);
    if (type === 0) {
      hold = held = 0;
      const len = (src[p] ?? 0) + (src[p + 1] ?? 0) * 256;
      p += 4;
      out.set(src.subarray(p, p + len), at);
      at += len;
      p += len;
      continue;
    }
    let lit: Code;
    let dist: Code;
    if (type === 1) {
      const l = new Uint8Array(288).map((_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8));
      lit = code(l);
      dist = code(new Uint8Array(30).fill(5));
    } else {
      const nlen = bits(5) + 257;
      const ndist = bits(5) + 1;
      const ncode = bits(4) + 4;
      const l = new Uint8Array(320);
      for (let i = 0; i < ncode; i++) l[ORDER[i] ?? 0] = bits(3);
      const lc = code(l.slice(0, 19));
      l.fill(0);
      let i = 0;
      while (i < nlen + ndist) {
        const s = next(lc);
        if (s < 16) l[i++] = s;
        else {
          const prev = s === 16 ? (l[i - 1] ?? 0) : 0;
          let rep = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7);
          while (rep--) l[i++] = prev;
        }
      }
      lit = code(l.slice(0, nlen));
      dist = code(l.slice(nlen, nlen + ndist));
    }
    for (;;) {
      const s = next(lit);
      if (s === 256) break;
      if (s < 256) {
        out[at++] = s;
        continue;
      }
      let len = (LENS[s - 257] ?? 0) + bits(LEXT[s - 257] ?? 0);
      const d = next(dist);
      const back = (DISTS[d] ?? 0) + bits(DEXT[d] ?? 0);
      while (len--) {
        out[at] = out[at - back] ?? 0;
        at++;
      }
    }
  }
  return out.buffer;
}
