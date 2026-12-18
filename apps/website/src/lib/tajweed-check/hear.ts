/**
 * What the model heard: HisnLabs Tajweed v2 (Apache-2.0; ONNX int8, 23 MB, served from
 * /models/tajweed-v2-int8.onnx) run in the visitor's browser with onnxruntime-web. Nothing is sent
 * anywhere. The audio (16 kHz mono, at most ~28 s at a time) gets 0.4 s of silence at both ends
 * like the model's training clips, its log-mel goes in, and the CTC best path comes out: the Quran
 * phonetic script with a probability and a time per symbol.
 */
import type * as OrtModule from "onnxruntime-web";
import { logMel } from "./mel";

const RATE = 16000;
const LEAD = Math.round(RATE * 0.4);
/** The model's symbols (config.json): index 0 is the CTC blank. */
export const PHONEMES = [..."ءبتثجحخدذرزسشصضطظعغفقكلمنهوياۦۥَُِ۪ـٲڇں۾ؙۜ"];
export const MODEL_URL = "/models/tajweed-v2-int8.onnx";
const MAX = Math.floor(RATE * 27.5);

export interface Heard {
  text: string;
  probs: number[];
  times: number[];
}

/** CTC best path of [frames × 43] log-probabilities, with each symbol's probability and time. */
export function decode(
  lp: Float32Array,
  frames: number,
  classes: number,
  seconds: number,
  offset = 0,
): Heard {
  const step = seconds / frames;
  const out: string[] = [];
  const probs: number[] = [];
  const times: number[] = [];
  let prev = 0;
  let last = -1;
  for (let t = 0; t < frames; t++) {
    let best = 0;
    let bv = -Infinity;
    for (let c = 0; c < classes; c++) {
      const v = lp[t * classes + c]!;
      if (v > bv) [bv, best] = [v, c];
    }
    if (best !== prev && best !== 0) {
      out.push(PHONEMES[best - 1]!);
      probs.push(Math.exp(bv));
      times.push((t + 0.5) * step - LEAD / RATE + offset);
    }
    if (best !== 0) last = t;
    prev = best;
  }
  times.push(last >= 0 ? (last + 1) * step - LEAD / RATE + offset : offset);
  return { text: out.join(""), probs, times };
}

/** Where to cut a long recording: the quietest 50 ms between 20 s and 27.5 s from `from`. */
function cutPoint(audio: Float32Array, from: number): number {
  const win = 800;
  let best = Math.min(audio.length, from + MAX);
  let bestE = Infinity;
  for (let s = from + RATE * 20; s + win < Math.min(audio.length, from + MAX); s += win / 2) {
    let e = 0;
    for (let i = s; i < s + win; i++) e += audio[i]! * audio[i]!;
    if (e < bestE) [bestE, best] = [e, s + win / 2];
  }
  return best;
}

type Ort = typeof OrtModule;
let session: Promise<{ ort: Ort; s: OrtModule.InferenceSession }> | null = null;

/** Loads onnxruntime-web and the model (once). onProgress: share of the model downloaded, 0–1. */
export function load(onProgress?: (p: number) => void) {
  session ??= (async () => {
    const ort = await import("onnxruntime-web/wasm");
    ort.env.wasm.numThreads = 1;
    const r = await fetch(MODEL_URL);
    if (!r.ok || !r.body) throw new Error(`model ${r.status}`);
    const total = Number(r.headers.get("content-length") ?? 0);
    const reader = r.body.getReader();
    const parts: Uint8Array[] = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      got += value.length;
      if (total) onProgress?.(got / total);
    }
    const bytes = new Uint8Array(got);
    let o = 0;
    for (const p of parts) {
      bytes.set(p, o);
      o += p.length;
    }
    const s = await ort.InferenceSession.create(bytes, { executionProviders: ["wasm"] });
    return { ort, s };
  })().catch((e: unknown) => {
    session = null;
    throw e;
  });
  return session;
}

async function hearPart(audio: Float32Array, offset: number): Promise<Heard> {
  const { ort, s } = await load();
  const padded = new Float32Array(audio.length + 2 * LEAD);
  padded.set(audio, LEAD);
  const { data, frames: all } = logMel(padded);
  const frames = Math.min(3000, Math.floor(all / 2) * 2);
  const mel = new Float32Array(80 * frames);
  for (let m = 0; m < 80; m++) mel.set(data.subarray(m * all, m * all + frames), m * frames);
  const out = await s.run({
    mel: new ort.Tensor("float32", mel, [1, 80, frames]),
    riwaya: new ort.Tensor("int64", BigInt64Array.from([0n]), [1]),
  });
  const lp = Object.values(out)[0]!;
  const [, f, c] = lp.dims as [number, number, number];
  return decode(lp.data as Float32Array, f, c, padded.length / RATE, offset);
}

/** What was heard in a recording of any length (cut at quiet moments into parts the model takes). */
export async function hear(audio: Float32Array): Promise<Heard> {
  const all: Heard = { text: "", probs: [], times: [] };
  for (let from = 0; from < audio.length;) {
    const to = audio.length - from <= MAX ? audio.length : cutPoint(audio, from);
    const h = await hearPart(audio.subarray(from, to), from / RATE);
    all.text += h.text;
    all.probs.push(...h.probs);
    all.times.push(...h.times.slice(0, -1));
    if (to >= audio.length) all.times.push(h.times[h.times.length - 1]!);
    from = to;
  }
  if (all.times.length === all.text.length) all.times.push(audio.length / RATE);
  return all;
}
