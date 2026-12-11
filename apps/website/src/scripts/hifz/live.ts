/**
 * Live recitation (التسميع المباشر): the reader recites a whole passage and its words appear as
 * they are recited, mistakes marked as they happen. The microphone is captured as 16 kHz samples
 * (public/hifz-capture.js), cut into parts at the reader's pauses (or after ten seconds), and each
 * part is sent to /recite as soon as it is cut; the words heard are aligned with the passage,
 * keeping the reader's place (align.ts, open end). The session is also recorded, compressed, to
 * listen to later, and the moments of the mistakes are kept as short clips (WAV).
 */
import { align, type WordState } from "./align";
import { ReciteError, encodeWav, recognize, recordingType } from "./voice";

const RATE = 16000;
/** The longest live session: thirty minutes. */
export const LIVE_MAX_SECONDS = 30 * 60;
/** How much recent audio is kept for clips of the mistakes (three minutes). */
const KEEP_SAMPLES = 3 * 60 * RATE;

type AC = typeof AudioContext;
const audioContextClass = (): AC | undefined =>
  typeof window === "undefined"
    ? undefined
    : window.AudioContext || (window as unknown as { webkitAudioContext?: AC }).webkitAudioContext;

export const liveSupported = () =>
  typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && !!audioContextClass();

export interface Heard {
  w: string;
  /** Seconds from the start of the session (pauses excluded). */
  t0: number;
  t1: number;
}

/** Cuts the microphone stream into parts at the reader's pauses. */
class Segmenter {
  private blocks: Float32Array[] = [];
  private level: number[] = [];
  private loud: boolean[] = [];
  private quiet: boolean[] = [];
  private start = 0;
  private noise = -1;
  private speech = 0;
  constructor(private emit: (start: number, pcm: Float32Array) => void) {}
  /** A block of 16 kHz samples starting at sample `at` of the session. */
  push(b: Float32Array, at: number) {
    if (!this.blocks.length) this.start = at;
    let e = 0;
    for (let i = 0; i < b.length; i++) e += b[i]! * b[i]!;
    const r = Math.sqrt(e / Math.max(1, b.length));
    if (this.noise < 0) this.noise = r;
    this.noise = r < this.noise ? r : this.noise + (r - this.noise) * 0.005;
    this.speech = r > this.speech ? r : this.speech * 0.998;
    const span = Math.max(0, this.speech - this.noise);
    this.blocks.push(b);
    this.level.push(r);
    this.loud.push(r > 0.012 && r > this.noise + 0.35 * span);
    this.quiet.push(r < 0.006 || r < this.noise + 0.18 * span);
    const n = this.blocks.length;
    const spoke = this.loud.some(Boolean);
    if (n >= 25 && spoke && this.quiet.slice(-4).every(Boolean)) this.cut(n - 2);
    else if (n >= 100) {
      // Ten seconds without a pause: cut at the quietest moment of the last three seconds.
      let best = n - 1;
      for (let k = n - 30; k < n; k++) if (this.level[k]! < this.level[best]!) best = k;
      this.cut(best + 1);
    } else if (n >= 30 && !spoke) this.drop(n - 2);
  }
  /** Sends what is left (on pause and at the end). */
  flush() {
    if (this.blocks.length && this.loud.some(Boolean)) this.cut(this.blocks.length);
    else this.drop(this.blocks.length);
  }
  private cut(k: number) {
    const parts = this.blocks.slice(0, k);
    const pcm = new Float32Array(parts.reduce((a, p) => a + p.length, 0));
    let o = 0;
    for (const p of parts) {
      pcm.set(p, o);
      o += p.length;
    }
    const start = this.start;
    this.drop(k);
    this.emit(start, pcm);
  }
  private drop(k: number) {
    for (const p of this.blocks.slice(0, k)) this.start += p.length;
    this.blocks = this.blocks.slice(k);
    this.level = this.level.slice(k);
    this.loud = this.loud.slice(k);
    this.quiet = this.quiet.slice(k);
  }
}

/**
 * Follows the reader through the passage. Words well behind the reader are settled ("committed")
 * so each new part is aligned only from there: quick even for a long surah.
 */
export class LiveAligner {
  states: WordState[];
  heardOf: number[];
  heard: Heard[] = [];
  /** Words before baseW (and heard words before baseH) are settled. */
  baseW = 0;
  baseH = 0;
  constructor(
    public words: string[],
    private onSettle?: (from: number, to: number) => void,
  ) {
    this.states = words.map(() => "pending");
    this.heardOf = words.map(() => -1);
  }
  add(words: Heard[]) {
    this.heard.push(...words);
    this.realign();
  }
  /** Settles everything (the end of the session). */
  settleAll() {
    this.realign();
    const to = this.words.length;
    if (to > this.baseW) this.onSettle?.(this.baseW, to);
    this.baseW = to;
    this.baseH = this.heard.length;
  }
  private realign() {
    const hs = this.heard.slice(this.baseH).map((h) => h.w);
    const ws = this.words.slice(this.baseW);
    if (!ws.length || !hs.length) return;
    const r = align(hs, ws, { open: true });
    for (let j = 0; j < ws.length; j++) {
      this.states[this.baseW + j] = r.states[j]!;
      this.heardOf[this.baseW + j] = r.heardOf[j]! >= 0 ? this.baseH + r.heardOf[j]! : -1;
    }
    // Settle up to the last word matched together with the one before it, once eight more
    // words have been heard after it.
    let settle = -1;
    for (let j = ws.length - 1; j >= 0; j--)
      if (r.states[j] === "ok" && (j === 0 || r.states[j - 1] === "ok") && hs.length - r.heardEnd[j]! >= 8) {
        settle = j;
        break;
      }
    if (settle >= 0) {
      const from = this.baseW;
      this.baseW += settle + 1;
      this.baseH += r.heardEnd[settle]!;
      this.onSettle?.(from, this.baseW);
    }
  }
  /** The first word not reached yet (-1 when all were). */
  next(): number {
    return this.states.indexOf("pending");
  }
}

export interface LiveEvents {
  /** The words' states changed. */
  update(): void;
  /** The microphone's level (0..1), several times a second. */
  level?(v: number): void;
  /** How many parts are waiting for their text. */
  waiting?(n: number): void;
  /** A part could not be checked (the error's code). */
  error?(code: ReciteError["code"] | "mic"): void;
  /** Every word of the passage has been reached. */
  complete?(): void;
}

export interface LiveResult {
  /** The compressed recording of the session, when the browser can record one. */
  audio: Blob | null;
  seconds: number;
}

/** A live recitation of one passage. */
export class LiveSession {
  readonly aligner: LiveAligner;
  /** Words revealed by «a peek». */
  readonly peeks = new Set<number>();
  /** Clips (WAV) around the mistaken words, by word index. */
  readonly clips = new Map<number, Blob>();
  paused = false;
  running = false;
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private nodes: AudioNode[] = [];
  private media: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private samples = 0;
  private pcm: Int16Array[] = [];
  private pcmStart = 0;
  private seg: Segmenter;
  private seq = 0;
  private applied = 0;
  private results = new Map<number, Heard[]>();
  private inFlight = 0;
  private stopped = false;

  constructor(
    words: string[],
    private ev: LiveEvents,
  ) {
    this.aligner = new LiveAligner(words, (from, to) => this.clipMistakes(from, to));
    this.seg = new Segmenter((start, pcm) => this.send(start, pcm));
  }

  get seconds() {
    return this.samples / RATE;
  }

  /** Starts listening. Call it from the tap that starts the session (iPhone needs that). */
  async start() {
    const Ctx = audioContextClass();
    if (!Ctx) throw new ReciteError("unavailable");
    // Made before anything is awaited, while the tap still counts.
    const ctx = new Ctx();
    this.ctx = ctx;
    void ctx.resume().catch(() => undefined);
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
      });
    } catch (e) {
      void ctx.close().catch(() => undefined);
      this.ctx = null;
      throw e;
    }
    const source = ctx.createMediaStreamSource(this.stream);
    const mute = ctx.createGain();
    mute.gain.value = 0;
    mute.connect(ctx.destination);
    let node: AudioNode;
    try {
      await ctx.audioWorklet.addModule("/hifz-capture.js");
      const w = new AudioWorkletNode(ctx, "hifz-capture");
      w.port.onmessage = (e: MessageEvent<Float32Array>) => this.block(e.data);
      node = w;
    } catch {
      // Older browsers: the same work on the page itself.
      const sp = ctx.createScriptProcessor(4096, 1, 1);
      const ratio = ctx.sampleRate / RATE;
      let acc = 0;
      let sum = 0;
      let count = 0;
      let out = new Float32Array(1600);
      let len = 0;
      sp.onaudioprocess = (e) => {
        const ch = e.inputBuffer.getChannelData(0);
        for (let i = 0; i < ch.length; i++) {
          sum += ch[i]!;
          count++;
          acc += 1;
          if (acc >= ratio) {
            acc -= ratio;
            out[len++] = sum / count;
            sum = 0;
            count = 0;
            if (len === out.length) {
              this.block(out);
              out = new Float32Array(1600);
              len = 0;
            }
          }
        }
      };
      node = sp;
    }
    source.connect(node);
    node.connect(mute);
    this.nodes = [source, node, mute];
    // The compressed recording, to listen to later and to send to a teacher.
    try {
      const type = recordingType();
      this.media = new MediaRecorder(this.stream, {
        ...(type ? { mimeType: type } : {}),
        audioBitsPerSecond: 32000,
      });
      this.chunks = [];
      this.media.ondataavailable = (e) => {
        if (e.data.size) this.chunks.push(e.data);
      };
      this.media.start(1000);
    } catch {
      this.media = null;
    }
    this.running = true;
  }

  private block(b: Float32Array) {
    if (!this.running || this.paused) return;
    let peak = 0;
    for (let i = 0; i < b.length; i += 4) peak = Math.max(peak, Math.abs(b[i]!));
    this.ev.level?.(peak);
    const at = this.samples;
    this.samples += b.length;
    const q = new Int16Array(b.length);
    for (let i = 0; i < b.length; i++) q[i] = Math.max(-1, Math.min(1, b[i]!)) * 0x7fff;
    this.pcm.push(q);
    let kept = this.samples - this.pcmStart;
    while (kept > KEEP_SAMPLES && this.pcm.length > 1) {
      const old = this.pcm.shift()!;
      this.pcmStart += old.length;
      kept -= old.length;
    }
    this.seg.push(b, at);
    if (this.seconds >= LIVE_MAX_SECONDS) this.ev.complete?.();
  }

  private send(start: number, pcm: Float32Array) {
    if (pcm.length < RATE * 0.4) return;
    const n = this.seq++;
    const offset = start / RATE;
    const wav = encodeWav(pcm);
    this.inFlight++;
    this.ev.waiting?.(this.inFlight);
    const attempt = async (tries: number): Promise<Heard[]> => {
      try {
        const r = await recognize(wav);
        return r.words.map(([w, t0, t1]) => ({ w, t0: offset + t0, t1: offset + t1 }));
      } catch (e) {
        const code = e instanceof ReciteError ? e.code : "network";
        if (tries > 0 && (code === "busy" || code === "slow" || code === "network")) {
          await new Promise((r) => setTimeout(r, code === "slow" ? 4000 : 1500));
          return attempt(tries - 1);
        }
        throw e;
      }
    };
    void attempt(2)
      .catch((e: unknown) => {
        this.ev.error?.(e instanceof ReciteError ? e.code : "network");
        return [] as Heard[];
      })
      .then((words) => {
        this.results.set(n, words);
        this.inFlight--;
        this.ev.waiting?.(this.inFlight);
        // Parts are applied in order, whichever answer comes first.
        let changed = false;
        while (this.results.has(this.applied)) {
          const got = this.results.get(this.applied)!;
          this.results.delete(this.applied);
          this.applied++;
          if (got.length && !this.stopped) {
            this.aligner.add(got);
            changed = true;
          }
        }
        if (changed) {
          this.ev.update();
          if (this.aligner.next() < 0) this.ev.complete?.();
        }
      });
  }

  /** The time (seconds) around a word, for its clip. */
  private span(j: number): [number, number] | null {
    const a = this.aligner;
    const h = a.heardOf[j]!;
    if (h >= 0 && a.heard[h]) return [a.heard[h].t0 - 0.45, a.heard[h].t1 + 0.45];
    let prev = -1;
    for (let x = j - 1; x >= 0; x--)
      if (a.heardOf[x]! >= 0) {
        prev = a.heardOf[x]!;
        break;
      }
    let next = -1;
    for (let x = j + 1; x < a.words.length; x++)
      if (a.heardOf[x]! >= 0) {
        next = a.heardOf[x]!;
        break;
      }
    const t0 = prev >= 0 ? a.heard[prev]!.t1 - 0.8 : next >= 0 ? a.heard[next]!.t0 - 2 : -1;
    const t1 = next >= 0 ? a.heard[next]!.t0 + 0.4 : prev >= 0 ? a.heard[prev]!.t1 + 1.5 : -1;
    if (t0 < -0.5 || t1 <= t0) return null;
    return [t0, Math.min(t1, t0 + 5)];
  }

  private clipMistakes(from: number, to: number) {
    for (let j = from; j < to; j++) {
      const s = this.aligner.states[j];
      if ((s !== "wrong" && s !== "missing") || this.clips.has(j)) continue;
      const sp = this.span(j);
      const clip = sp && this.clip(sp[0], sp[1]);
      if (clip) this.clips.set(j, clip);
    }
  }

  private clip(t0: number, t1: number): Blob | null {
    const a = Math.max(0, Math.floor(t0 * RATE));
    const b = Math.min(this.samples, Math.floor(t1 * RATE));
    if (b - a < RATE * 0.3 || a < this.pcmStart) return null;
    const out = new Float32Array(b - a);
    let pos = this.pcmStart;
    for (const c of this.pcm) {
      const s = Math.max(a, pos);
      const e = Math.min(b, pos + c.length);
      for (let x = s; x < e; x++) out[x - a] = c[x - pos]! / 0x8000;
      pos += c.length;
      if (pos >= b) break;
    }
    return encodeWav(out);
  }

  pause() {
    if (!this.running || this.paused) return;
    this.paused = true;
    this.seg.flush();
    try {
      this.media?.pause();
    } catch {
      // keeps recording; the clips do not depend on it
    }
  }

  resume() {
    if (!this.running || !this.paused) return;
    this.paused = false;
    void this.ctx?.resume().catch(() => undefined);
    try {
      this.media?.resume();
    } catch {
      // see pause()
    }
  }

  /** Shows the next word for a moment; counted as a peek. Returns its index (-1 if none). */
  peek(): number {
    const j = this.aligner.next();
    if (j >= 0) this.peeks.add(j);
    return j;
  }

  /** Ends the session: waits for the last parts and settles every word. */
  async finish(): Promise<LiveResult> {
    if (!this.running) return { audio: null, seconds: this.seconds };
    this.running = false;
    this.seg.flush();
    const audio = await new Promise<Blob | null>((resolve) => {
      const m = this.media;
      if (!m || m.state === "inactive") {
        resolve(this.chunks.length ? new Blob(this.chunks, { type: m?.mimeType || "audio/webm" }) : null);
        return;
      }
      m.onstop = () =>
        resolve(this.chunks.length ? new Blob(this.chunks, { type: m.mimeType || "audio/webm" }) : null);
      try {
        m.stop();
      } catch {
        resolve(null);
      }
    });
    this.release();
    const until = Date.now() + 25_000;
    while (this.applied < this.seq && Date.now() < until) await new Promise((r) => setTimeout(r, 150));
    this.stopped = true;
    this.aligner.settleAll();
    this.ev.update();
    this.pcm = [];
    return { audio, seconds: this.seconds };
  }

  /** Stops without keeping anything (leaving the page). */
  cancel() {
    this.running = false;
    this.stopped = true;
    try {
      if (this.media && this.media.state !== "inactive") this.media.stop();
    } catch {
      // already stopped
    }
    this.release();
    this.pcm = [];
  }

  private release() {
    for (const n of this.nodes) {
      try {
        n.disconnect();
      } catch {
        // already disconnected
      }
    }
    this.nodes = [];
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    void this.ctx?.close().catch(() => undefined);
    this.ctx = null;
  }
}
