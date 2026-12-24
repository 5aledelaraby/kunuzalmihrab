/**
 * The reader's voice during a live session, as 16 kHz samples kept on the page: for the clips of the
 * mistakes, for a last check of the whole recitation at once, and for the recording itself when
 * the microphone was opened more than once. The last ten minutes are kept (about 19 MB).
 */
import { encodeWav } from "./voice";

export const RATE = 16000;
const KEEP_SECONDS = 10 * 60;

export class Tape {
  private chunks: { t: number; pcm: Int16Array; level: number }[] = [];
  private kept = 0;
  /** Something was dropped to make room. */
  private dropped = false;

  /** Adds a block recorded at second `t` of the session. */
  push(b: Float32Array, t: number, level: number) {
    const pcm = new Int16Array(b.length);
    for (let i = 0; i < b.length; i++) pcm[i] = Math.max(-1, Math.min(1, b[i]!)) * 0x7fff;
    this.chunks.push({ t, pcm, level });
    this.kept += b.length / RATE;
    while (this.kept > KEEP_SECONDS && this.chunks.length > 1) {
      this.kept -= this.chunks.shift()!.pcm.length / RATE;
      this.dropped = true;
    }
  }

  get seconds() {
    return this.kept;
  }

  /** Everything recorded is still here. */
  get whole() {
    return !this.dropped && this.chunks.length > 0;
  }

  private join(from: number, to: number): Float32Array {
    const part = this.chunks.slice(from, to);
    const out = new Float32Array(part.reduce((a, c) => a + c.pcm.length, 0));
    let o = 0;
    for (const c of part) for (let i = 0; i < c.pcm.length; i++) out[o++] = c.pcm[i]! / 0x8000;
    return out;
  }

  /** The voice between two moments (seconds), as WAV; null when it is not kept or too short. */
  clip(t0: number, t1: number): Blob | null {
    const first = this.chunks[0];
    if (!first || t1 <= 0 || t0 < first.t - 0.5) return null;
    const from = this.chunks.findIndex((c) => c.t + c.pcm.length / RATE > t0);
    if (from < 0) return null;
    let to = from;
    while (to < this.chunks.length && this.chunks[to]!.t < t1) to++;
    const pcm = this.join(from, to);
    return pcm.length < RATE * 0.3 ? null : encodeWav(pcm);
  }

  /** All that is kept, as WAV. */
  all(): Blob | null {
    return this.chunks.length ? encodeWav(this.join(0, this.chunks.length)) : null;
  }

  /** Parts of at most `max` seconds, cut at quiet moments: where each starts, and its voice. */
  parts(max: number): { t: number; wav: Blob }[] {
    const limit = Math.round(max * 10);
    const out: { t: number; wav: Blob }[] = [];
    let from = 0;
    while (from < this.chunks.length) {
      let to = this.chunks.length;
      if (to - from > limit) {
        let best = from + limit - 1;
        for (let k = from + Math.round(limit * 0.65); k < from + limit; k++)
          if (this.chunks[k]!.level < this.chunks[best]!.level) best = k;
        to = best + 1;
      }
      out.push({ t: this.chunks[from]!.t, wav: encodeWav(this.join(from, to)) });
      from = to;
    }
    return out;
  }

  clear() {
    this.chunks = [];
    this.kept = 0;
  }
}
