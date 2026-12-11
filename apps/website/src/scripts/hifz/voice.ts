/**
 * Recording the reader and turning the recitation into text (POST /recite, apps/api/src/recite.ts).
 * The recording is decoded in the browser and resampled to 16 kHz mono WAV (what the recognizer
 * uses), split at a quiet moment into parts of at most 140 seconds, and sent part by part.
 */
export const voiceSupported = () =>
  typeof navigator !== "undefined" &&
  !!navigator.mediaDevices?.getUserMedia &&
  typeof window !== "undefined" &&
  typeof window.MediaRecorder !== "undefined";

const RATE = 16000;
const PART_SECONDS = 140;
/** The longest recording checked at once (a page or a long passage fits well within it). */
export const MAX_SECONDS = 15 * 60;

/** The recording format: Safari (and every browser on iPhone) records MP4 best; the others WebM with Opus. */
export function recordingType(): string | undefined {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function")
    return undefined;
  const webkit =
    /Safari\//.test(navigator.userAgent) && !/Chrome\/|Chromium\/|Android/.test(navigator.userAgent);
  const types = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg;codecs=opus"];
  if (webkit) types.unshift("audio/mp4");
  return types.find((t) => MediaRecorder.isTypeSupported(t));
}

export class Recorder {
  private rec: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: Blob[] = [];
  private meter: { ctx: AudioContext; analyser: AnalyserNode; buf: Float32Array<ArrayBuffer> } | null = null;
  started = 0;
  get active() {
    return this.rec?.state === "recording";
  }
  /** How loud the microphone is right now (0..1), to show that it hears the reader. */
  level(): number {
    const m = this.meter;
    if (!m) return 0;
    m.analyser.getFloatTimeDomainData(m.buf);
    let peak = 0;
    for (const v of m.buf) peak = Math.max(peak, Math.abs(v));
    return peak;
  }
  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({
      // Recitation is melodic: noise suppression and echo cancellation (made for calls) can blur it.
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true, channelCount: 1 },
    });
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      ctx.createMediaStreamSource(this.stream).connect(analyser);
      this.meter = { ctx, analyser, buf: new Float32Array(analyser.fftSize) };
      void ctx.resume().catch(() => undefined);
    } catch {
      this.meter = null;
    }
    const type = recordingType();
    this.rec = new MediaRecorder(this.stream, type ? { mimeType: type } : undefined);
    this.chunks = [];
    this.rec.ondataavailable = (e) => {
      if (e.data.size) this.chunks.push(e.data);
    };
    this.rec.start(250);
    this.started = Date.now();
  }
  stop(): Promise<Blob> {
    return new Promise((resolve) => {
      const r = this.rec;
      if (!r || r.state === "inactive") {
        this.release();
        resolve(new Blob(this.chunks));
        return;
      }
      r.onstop = () => {
        this.release();
        resolve(new Blob(this.chunks, { type: r.mimeType || "audio/webm" }));
      };
      r.stop();
    });
  }
  cancel() {
    try {
      if (this.rec && this.rec.state !== "inactive") this.rec.stop();
    } catch {
      // already stopped
    }
    this.release();
  }
  private release() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    void this.meter?.ctx.close().catch(() => undefined);
    this.meter = null;
  }
}

export function encodeWav(pcm: Float32Array): Blob {
  const out = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const text = (o: number, s: string) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  text(0, "RIFF");
  out.setUint32(4, 36 + pcm.length * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true);
  out.setUint16(22, 1, true);
  out.setUint32(24, RATE, true);
  out.setUint32(28, RATE * 2, true);
  out.setUint16(32, 2, true);
  out.setUint16(34, 16, true);
  text(36, "data");
  out.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) {
    const v = Math.max(-1, Math.min(1, pcm[i]!));
    out.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true);
  }
  return new Blob([out.buffer], { type: "audio/wav" });
}

/** The quietest 100 ms between two sample positions. */
function quietest(pcm: Float32Array, from: number, to: number): number {
  const win = RATE / 10;
  let best = to;
  let bestE = Infinity;
  for (let s = Math.max(0, from); s + win <= Math.min(to, pcm.length); s += win / 2) {
    let e = 0;
    for (let i = s; i < s + win; i++) e += pcm[i]! * pcm[i]!;
    if (e < bestE) {
      bestE = e;
      best = s + win / 2;
    }
  }
  return Math.floor(best);
}

export interface Prepared {
  parts: Blob[];
  seconds: number;
  /** How loud the recording is (0..1), to tell silence from speech. */
  level: number;
}

/** Decodes any recording the browser can play and makes 16 kHz mono WAV parts of it. */
export async function prepare(blob: Blob): Promise<Prepared> {
  const AC =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AC();
  let audio: AudioBuffer;
  try {
    audio = await ctx.decodeAudioData(await blob.arrayBuffer());
  } finally {
    void ctx.close();
  }
  if (audio.duration > MAX_SECONDS) throw new ReciteError("long");
  const length = Math.max(1, Math.ceil(audio.duration * RATE));
  const off = new OfflineAudioContext(1, length, RATE);
  const src = off.createBufferSource();
  src.buffer = audio;
  src.connect(off.destination);
  src.start();
  const pcm = (await off.startRendering()).getChannelData(0);
  let peak = 0;
  for (let i = 0; i < pcm.length; i += 64) peak = Math.max(peak, Math.abs(pcm[i]!));
  const parts: Blob[] = [];
  const max = PART_SECONDS * RATE;
  let pos = 0;
  while (pcm.length - pos > max) {
    const cut = quietest(pcm, pos + max - 12 * RATE, pos + max);
    parts.push(encodeWav(pcm.subarray(pos, cut)));
    pos = cut;
  }
  parts.push(encodeWav(pcm.subarray(pos)));
  return { parts, seconds: audio.duration, level: peak };
}

export class ReciteError extends Error {
  constructor(public code: "busy" | "slow" | "unavailable" | "network" | "silent" | "long") {
    super(code);
  }
}

/** A recognized word and its time in the recording, in seconds. */
export type TimedWord = [word: string, start: number, end: number];

/** Sends one 16 kHz WAV part to /recite: its text, words with times, and how long the speech lasted. */
export async function recognize(part: Blob): Promise<{ text: string; speech: number; words: TimedWord[] }> {
  let res: Response;
  try {
    res = await fetch("/recite", { method: "POST", headers: { "content-type": "audio/wav" }, body: part });
  } catch {
    throw new ReciteError("network");
  }
  if (res.status === 429) throw new ReciteError("slow");
  if (res.status === 503 || res.status === 404) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new ReciteError(body.error === "busy" ? "busy" : "unavailable");
  }
  if (!res.ok) throw new ReciteError("busy");
  const body = (await res.json().catch(() => ({}))) as { text?: string; speech?: number; words?: unknown };
  const words = Array.isArray(body.words)
    ? (body.words as unknown[])
        .filter((w): w is TimedWord => Array.isArray(w) && typeof w[0] === "string")
        .map((w) => [w[0], Number(w[1]) || 0, Number(w[2]) || 0] as TimedWord)
    : [];
  return { text: typeof body.text === "string" ? body.text : "", speech: Number(body.speech) || 0, words };
}

/** The text of a recitation, and how long the speech itself lasted (seconds). */
export async function transcribe(p: Prepared): Promise<{ text: string; speech: number }> {
  if (p.level < 0.02) throw new ReciteError("silent");
  const texts: string[] = [];
  let speech = 0;
  for (const part of p.parts) {
    const r = await recognize(part);
    if (r.text) texts.push(r.text);
    speech += r.speech;
  }
  return { text: texts.join(" ").trim(), speech: speech || p.seconds };
}
