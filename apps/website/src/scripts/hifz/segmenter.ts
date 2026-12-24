/**
 * Cuts the microphone stream (blocks of 100 ms) into parts at the reader's pauses. Loud and quiet
 * are judged against the last six seconds (the quietest and loudest moments there), so a voice that
 * grows softer, or a microphone that adjusts its own level, is still followed, and against the
 * quietest stretch of the session, so a long steady recitation is never taken for background. A
 * part is dropped only when nothing in it stands out from the background.
 */
const RECENT = 60;
/** A part is at least two seconds; a pause is four quiet blocks. */
const MIN = 20;
const PAUSE = 4;
/** Eight seconds without a pause: the part is cut at the quietest moment of its last three. */
const MAX = 80;
/** Four seconds with no voice in them are dropped, but for the last half second. */
const SILENT = 40;

const at = (sorted: number[], q: number) => sorted[Math.floor(sorted.length * q)] ?? 0;
export const loudness = (b: Float32Array) => {
  let e = 0;
  for (let i = 0; i < b.length; i++) e += b[i]! * b[i]!;
  return Math.sqrt(e / Math.max(1, b.length));
};

export class Segmenter {
  private blocks: Float32Array[] = [];
  private level: number[] = [];
  private recent: number[] = [];
  /** The background: the quietest stretch heard since the microphone opened. */
  private floor = Infinity;
  private start = 0;
  constructor(private emit: (start: number, blocks: Float32Array[]) => void) {}

  private bounds(): [number, number] {
    const r = [...this.recent].sort((a, b) => a - b);
    const lo = at(r, 0.1);
    return [lo, Math.max(at(r, 0.9), lo)];
  }

  private isQuiet(r: number, [lo, hi]: [number, number]) {
    return r < 0.004 || (r < lo + 0.08 * (hi - lo) && r < lo * 3 + 0.02);
  }

  /** Whether someone spoke in this part. */
  private spoke([lo]: [number, number]): boolean {
    if (this.level.length < 3) return false;
    const r = [...this.level].sort((a, b) => a - b);
    const loud = at(r, 0.9);
    if (loud < 0.008) return false;
    const mean = r.reduce((a, x) => a + x, 0) / r.length;
    const spread = Math.sqrt(r.reduce((a, x) => a + (x - mean) ** 2, 0) / r.length) / mean;
    // A voice moves; a fan or a street far away hardly does.
    return loud > lo * 2.5 || loud > this.floor * 3 || (loud > 0.03 && spread > 0.15);
  }

  /** A block starting at second `time` of the session. */
  push(b: Float32Array, time: number) {
    if (!this.blocks.length) this.start = time;
    const r = loudness(b);
    this.recent.push(r);
    if (this.recent.length > RECENT) this.recent.shift();
    if (this.recent.length >= 10) this.floor = Math.min(this.floor, this.bounds()[0]);
    this.blocks.push(b);
    this.level.push(r);
    const n = this.blocks.length;
    const bounds = this.bounds();
    const spoke = this.spoke(bounds);
    const tail = this.level.slice(-PAUSE);
    // A pause: the part ends in its middle.
    if (n >= MIN && spoke && tail.every((x) => this.isQuiet(x, bounds))) this.cut(n - PAUSE / 2);
    else if (n >= MAX) {
      let best = n - 1;
      for (let k = n - 30; k < n; k++) if (this.level[k]! < this.level[best]!) best = k;
      this.cut(best + 1);
    } else if (n >= SILENT && !spoke) this.drop(n - 5);
  }

  /** Sends what is left (when the listening stops). */
  flush() {
    if (this.blocks.length && this.spoke(this.bounds())) this.cut(this.blocks.length);
    else this.drop(this.blocks.length);
  }

  private cut(k: number) {
    const part = this.blocks.slice(0, k);
    const start = this.start;
    this.drop(k);
    this.emit(start, part);
  }

  private drop(k: number) {
    for (const b of this.blocks.slice(0, k)) this.start += b.length / 16000;
    this.blocks = this.blocks.slice(k);
    this.level = this.level.slice(k);
  }
}
