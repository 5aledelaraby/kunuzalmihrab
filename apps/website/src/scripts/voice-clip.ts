/**
 * One spoken phrase, recorded and turned into text by the site (POST /recite): how the search by voice
 * listens on an iPhone, whose browser's own recognition hears only once in a tab (lib/web-speech.ts).
 * The recording ends by itself at the pause after the words, is cut to the words, and is a few seconds
 * long at most, since the site's free daily allowance is shared with the recitation.
 */
import { captureWorklet, micContext, openMic, releaseMic, running } from "../lib/mic-audio";
import { RATE, encodeWav } from "../lib/wav";

export type ClipProblem = "denied" | "unavailable" | "silent";

export interface ClipEvents {
  /** Sound is coming from the microphone: time to speak. */
  listening(): void;
  /** The microphone is free again; `wav` is null when nothing was said. */
  recorded(wav: Blob | null): void;
  failed(problem: ClipProblem): void;
}

/** The visitor may take a while to answer the browser's question about the microphone. */
const ASK_MS = 45_000;
const ANSWER_MS = 12_000;
/** In blocks of 100 ms: the pause that ends a phrase, the longest phrase, and the wait for its start. */
const PAUSE = 9;
const LONGEST = 60;
const WAIT = 70;
/** Kept before and after the words. */
const MARGIN = 3;
/** A microphone that gives nothing, or pure silence, for this long is opened once more. */
const DEAF_MS = 2_000;

const loudness = (b: Float32Array) => Math.sqrt(b.reduce((e, x) => e + x * x, 0) / Math.max(1, b.length));

export const clipSupported = () =>
  typeof navigator !== "undefined" &&
  !!navigator.mediaDevices?.getUserMedia &&
  !!(window.AudioContext ?? (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext);

/** Finds the words in the blocks as they come. */
export class Phrase {
  private readonly level: number[] = [];
  /** The quietest moment so far: the room without a voice. */
  private floor = Infinity;
  private peak = 0;
  private first = -1;
  private last = -1;

  /** True when the phrase is over, or none is coming. */
  add(r: number): boolean {
    const { level } = this;
    level.push(r);
    const n = level.length;
    this.peak = Math.max(this.peak, r);
    if (n >= 3) this.floor = Math.min(this.floor, (level[n - 1]! + level[n - 2]! + level[n - 3]!) / 3);
    // Judged again each time: who speaks at once is told from the room only at the first pause.
    const voice = Math.max(0.006, this.floor * 2, this.peak * 0.2);
    // One loud moment alone is a knock, not a word.
    this.first = level.findIndex((x, i) => x > voice && (level[i + 1] ?? 0) > voice);
    if (this.first < 0) return n >= WAIT;
    this.last = level.findLastIndex((x) => x > voice);
    return n - 1 - this.last >= PAUSE || n - this.first >= LONGEST;
  }

  /** The blocks to send, or null when nobody spoke. */
  range(): [number, number] | null {
    if (this.first >= 0)
      return [Math.max(0, this.first - MARGIN), Math.min(this.level.length, this.last + 1 + MARGIN)];
    // A soft voice in a noisy room may not stand out: what is not silence is sent as it is.
    return this.level.length >= 5 && this.peak > 0.004 ? [0, this.level.length] : null;
  }
}

export class VoiceClip {
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private nodes: AudioNode[] = [];
  private blocks: Float32Array[] = [];
  private phrase = new Phrase();
  private over = false;
  private heard = false;
  private tries = 0;
  private watch: ReturnType<typeof setTimeout> | undefined;

  /** Call it from the press. */
  constructor(private readonly ev: ClipEvents) {
    void this.open();
  }

  /** The visitor has finished: what was said so far is sent. */
  finish() {
    if (this.over) return;
    this.cancel();
    const range = this.phrase.range();
    if (!range) return this.ev.recorded(null);
    const part = this.blocks.slice(...range);
    const pcm = new Float32Array(Math.max(part.length * (RATE / 10), RATE));
    part.forEach((b, i) => pcm.set(b, i * (RATE / 10)));
    this.ev.recorded(encodeWav(pcm));
  }

  cancel() {
    this.over = true;
    this.close();
  }

  private close() {
    clearTimeout(this.watch);
    releaseMic(this.stream, this.nodes, this.ctx);
    this.stream = this.ctx = null;
    this.nodes = [];
  }

  private async open() {
    // Made before anything is awaited, while the press still counts.
    const ctx = micContext();
    if (!ctx) return this.fail("unavailable");
    this.ctx = ctx;
    const module = captureWorklet(ctx);
    let stream: MediaStream;
    try {
      stream = await openMic(ASK_MS);
    } catch (e) {
      const name = (e as { name?: string })?.name;
      return this.fail(name === "NotAllowedError" || name === "SecurityError" ? "denied" : "unavailable");
    }
    if (this.over) return releaseMic(stream, [], ctx);
    this.stream = stream;
    try {
      const node = (await module) ? this.worklet(ctx) : this.processor(ctx);
      if (this.over) return;
      const source = ctx.createMediaStreamSource(stream);
      // Into a stream that goes nowhere, never to the speakers.
      const sink = ctx.createMediaStreamDestination();
      this.nodes = [source, node, sink];
      source.connect(node);
      node.connect(sink);
      await running(ctx);
    } catch {
      return this.fail("unavailable");
    }
    if (!this.over && !this.heard) this.watch = setTimeout(() => this.again(), DEAF_MS);
  }

  private again() {
    if (this.over || this.heard) return;
    if (this.tries++) return this.fail("silent");
    this.close();
    void this.open();
  }

  private fail(problem: ClipProblem) {
    if (this.over) return;
    this.cancel();
    this.ev.failed(problem);
  }

  private block(ctx: AudioContext, b: Float32Array) {
    if (this.over || ctx !== this.ctx) return;
    const r = loudness(b);
    if (!this.heard) {
      // Pure silence is a microphone that is not really open: a real one always has some noise.
      if (r < 1e-6) return;
      this.heard = true;
      clearTimeout(this.watch);
      this.ev.listening();
    }
    this.blocks.push(b);
    if (this.phrase.add(r)) this.finish();
  }

  private worklet(ctx: AudioContext): AudioNode {
    const w = new AudioWorkletNode(ctx, "hifz-capture");
    w.port.onmessage = (e: MessageEvent<Float32Array>) => this.block(ctx, e.data);
    return w;
  }

  /** Older browsers: the same work on the page itself. */
  private processor(ctx: AudioContext): AudioNode {
    const sp = ctx.createScriptProcessor(4096, 1, 1);
    const ratio = ctx.sampleRate / RATE;
    let acc = 0;
    let sum = 0;
    let count = 0;
    let out: number[] = [];
    sp.onaudioprocess = (e) => {
      for (const x of e.inputBuffer.getChannelData(0)) {
        sum += x;
        count++;
        if (++acc < ratio) continue;
        acc -= ratio;
        out.push(sum / count);
        sum = count = 0;
        if (out.length < RATE / 10) continue;
        this.block(ctx, Float32Array.from(out));
        out = [];
      }
    };
    return sp;
  }
}

/** What was said in it, in this language; empty when no words were found. */
export async function clipText(wav: Blob, lang: string): Promise<string> {
  const r = await fetch(`/recite?lang=${lang}`, {
    method: "POST",
    headers: { "content-type": "audio/wav" },
    body: wav,
    signal: AbortSignal.timeout(ANSWER_MS),
  });
  if (!r.ok) throw new Error(String(r.status));
  return ((await r.json()) as { text?: string }).text?.trim() ?? "";
}
