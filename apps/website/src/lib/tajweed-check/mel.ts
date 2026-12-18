/**
 * Whisper's 80-band log-mel spectrogram of 16 kHz audio (as faster-whisper's FeatureExtractor,
 * without padding): Hann window 400, hop 160, power spectrum, Slaney mel bands, log10, the top
 * 8 dB kept, scaled by (x + 4) / 4. One frame per 10 ms.
 */
const N_FFT = 400;
const HOP = 160;
const BINS = N_FFT / 2 + 1;
const MELS = 80;

let filters: Float32Array | null = null;
let cosT: Float32Array | null = null;
let sinT: Float32Array | null = null;
let win: Float32Array | null = null;

function melFilters(): Float32Array {
  const sr = 16000;
  const fft = Array.from({ length: BINS }, (_, k) => (k * sr) / N_FFT);
  const maxMel = 45.245640471924965;
  const fSp = 200 / 3;
  const minLogHz = 1000;
  const minLogMel = minLogHz / fSp;
  const logstep = Math.log(6.4) / 27;
  const freqs = Array.from({ length: MELS + 2 }, (_, i) => {
    const mel = (maxMel * i) / (MELS + 1);
    return mel >= minLogMel ? minLogHz * Math.exp(logstep * (mel - minLogMel)) : fSp * mel;
  });
  const out = new Float32Array(MELS * BINS);
  for (let m = 0; m < MELS; m++) {
    const enorm = 2 / (freqs[m + 2]! - freqs[m]!);
    for (let k = 0; k < BINS; k++) {
      const lower = -(freqs[m]! - fft[k]!) / (freqs[m + 1]! - freqs[m]!);
      const upper = (freqs[m + 2]! - fft[k]!) / (freqs[m + 2]! - freqs[m + 1]!);
      out[m * BINS + k] = Math.max(0, Math.min(lower, upper)) * enorm;
    }
  }
  return out;
}

function tables() {
  if (filters) return;
  filters = melFilters();
  cosT = new Float32Array(BINS * N_FFT);
  sinT = new Float32Array(BINS * N_FFT);
  for (let k = 0; k < BINS; k++)
    for (let n = 0; n < N_FFT; n++) {
      const a = (2 * Math.PI * k * n) / N_FFT;
      cosT[k * N_FFT + n] = Math.cos(a);
      sinT[k * N_FFT + n] = Math.sin(a);
    }
  win = new Float32Array(N_FFT);
  for (let n = 0; n < N_FFT; n++) win[n] = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / N_FFT);
}

/** [80 × frames] log-mel, row by row (frames = floor(samples / 160)). */
export function logMel(audio: Float32Array): { data: Float32Array; frames: number } {
  tables();
  const pad = N_FFT / 2;
  const x = new Float32Array(audio.length + 2 * pad);
  x.set(audio, pad);
  for (let i = 0; i < pad; i++) {
    x[pad - 1 - i] = audio[Math.min(audio.length - 1, i + 1)] ?? 0; // reflect
    x[pad + audio.length + i] = audio[Math.max(0, audio.length - 2 - i)] ?? 0;
  }
  const frames = Math.floor(audio.length / HOP);
  const mel = new Float32Array(MELS * frames);
  const frame = new Float32Array(N_FFT);
  const power = new Float32Array(BINS);
  let max = -Infinity;
  for (let t = 0; t < frames; t++) {
    const o = t * HOP;
    for (let n = 0; n < N_FFT; n++) frame[n] = x[o + n]! * win![n]!;
    for (let k = 0; k < BINS; k++) {
      let re = 0;
      let im = 0;
      const r = k * N_FFT;
      for (let n = 0; n < N_FFT; n++) {
        re += frame[n]! * cosT![r + n]!;
        im -= frame[n]! * sinT![r + n]!;
      }
      power[k] = re * re + im * im;
    }
    for (let m = 0; m < MELS; m++) {
      let s = 0;
      const r = m * BINS;
      for (let k = 0; k < BINS; k++) s += filters![r + k]! * power[k]!;
      const v = Math.log10(Math.max(s, 1e-10));
      mel[m * frames + t] = v;
      if (v > max) max = v;
    }
  }
  for (let i = 0; i < mel.length; i++) mel[i] = (Math.max(mel[i]!, max - 8) + 4) / 4;
  return { data: mel, frames };
}
