/**
 * Listening with the AI: the microphone is captured as 16 kHz samples (public/hifz-capture.js), cut
 * into parts at the reader's pauses (segmenter.ts), and each part is sent to /recite as soon as it
 * is cut (parts.ts). The voice is also recorded, compressed, to listen to later (tape.ts keeps the
 * samples for the clips of the mistakes).
 *
 * A phone takes the microphone away without a word: a call, another app, the screen turned off, a
 * headset unplugged; on iPhone it may also hand over a microphone that gives only silence. So the
 * sound itself is watched, and the microphone is opened again when it stops coming.
 */
import { captureWorklet, micContext, openMic, releaseMic, running } from "../../lib/mic-audio";
import { ListenError, type FailCode, type Listener, type ListenerEvents, type Trouble } from "./listener";
import { PartQueue } from "./parts";
import { Segmenter, loudness } from "./segmenter";
import { RATE, type Tape } from "./tape";
import { encodeWav, recordingType } from "./voice";

type AC = typeof AudioContext;
const audioContextClass = (): AC | undefined =>
  typeof window === "undefined"
    ? undefined
    : window.AudioContext || (window as unknown as { webkitAudioContext?: AC }).webkitAudioContext;

export const liveSupported = () =>
  typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && !!audioContextClass();

/** The reader may take a while to answer the browser's question about the microphone. */
const ASK_MS = 45_000;
/** No sound at all, or a microphone taken by a call, for this long: it is opened again. */
const STALL_MS = 3000;
const MUTED_MS = 6000;
const TRIES = [300, 1000, 2500, 5000];

const micError = (e: unknown): FailCode => {
  if (e instanceof ListenError) return e.code;
  const name = (e as { name?: string })?.name;
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "nomic";
  return "start";
};

/** One opening of the microphone, from getUserMedia to its release. */
interface Capture {
  ctx: AudioContext;
  stream: MediaStream;
  nodes: AudioNode[];
  media: MediaRecorder | null;
  chunks: Blob[];
  /** When the last block came, and since when they are pure silence. */
  last: number;
  silentSince: number;
  mutedSince: number;
}

export class AiListener implements Listener {
  readonly engine = "ai" as const;
  private cap: Capture | null = null;
  /** Listening is wanted (between open and close). */
  private on = false;
  /** Changes with every open and close: what was started before it no longer counts. */
  private turn = 0;
  private seg: Segmenter;
  private queue: PartQueue;
  private watch: ReturnType<typeof setInterval> | undefined;
  private closed: () => void = () => undefined;
  private reopening = false;
  private trouble: { mic: Trouble; net: Trouble } = { mic: null, net: null };
  /** Times the microphone was opened again without any sound coming from it. */
  private deaf = 0;
  /** The compressed recordings, one for each opening. */
  private recordings: Promise<Blob | null>[] = [];

  constructor(
    private ev: ListenerEvents,
    private tape: Tape,
  ) {
    this.seg = new Segmenter((t0, blocks) => {
      const n = blocks.reduce((a, b) => a + b.length, 0);
      if (n < RATE * 0.4) return;
      const pcm = new Float32Array(n);
      let o = 0;
      for (const b of blocks) {
        pcm.set(b, o);
        o += b.length;
      }
      this.queue.add(t0, n / RATE, encodeWav(pcm));
    });
    this.queue = new PartQueue({
      heard: (w) => ev.heard(w),
      lost: (a, b) => ev.lost(a, b),
      waiting: (n) => ev.waiting(n),
      trouble: (t) => this.tell({ net: t }),
      failed: (code) => ev.failed(code),
    });
  }

  /** What is in the way: the microphone first, then the connection. */
  private tell(t: { mic?: Trouble; net?: Trouble }) {
    const before = this.trouble.mic ?? this.trouble.net;
    Object.assign(this.trouble, t);
    const now = this.trouble.mic ?? this.trouble.net;
    if (now !== before) this.ev.trouble(now);
  }

  async open() {
    this.on = true;
    const turn = ++this.turn;
    this.deaf = 0;
    const closed = new Promise<null>((r) => (this.closed = () => r(null)));
    const opening = this.capture(ASK_MS);
    // Closed while the microphone was still being asked for: it is let go as soon as it opens.
    void opening.then(
      (cap) => {
        if (turn !== this.turn) this.release(cap);
      },
      () => undefined,
    );
    let cap: Capture | null;
    try {
      cap = await Promise.race([opening, closed]);
    } catch (e) {
      if (turn === this.turn) this.on = false;
      throw new ListenError(micError(e));
    }
    if (!cap || turn !== this.turn) return;
    this.cap = cap;
    cap.last = Date.now();
    clearInterval(this.watch);
    this.watch = setInterval(() => this.check(), 500);
  }

  close() {
    this.on = false;
    this.turn++;
    this.closed();
    clearInterval(this.watch);
    this.seg.flush();
    const cap = this.cap;
    this.cap = null;
    if (cap) this.release(cap);
    this.tell({ mic: null });
    this.ev.level(0);
  }

  settled(ms: number) {
    return this.queue.settled(ms);
  }

  destroy() {
    this.close();
    this.queue.stop();
  }

  /** The recording of the session when the microphone was opened once only. */
  async recording(): Promise<Blob | null> {
    const all = (await Promise.all(this.recordings)).filter((b): b is Blob => !!b && b.size > 0);
    return this.recordings.length === 1 ? (all[0] ?? null) : null;
  }

  private async capture(wait: number): Promise<Capture> {
    // Made before anything is awaited, while the tap still counts.
    const ctx = micContext();
    if (!ctx) throw new ListenError("unavailable");
    // Loaded while the microphone opens, so listening starts at once.
    const module = captureWorklet(ctx);
    let stream: MediaStream;
    try {
      stream = await openMic(wait);
    } catch (e) {
      releaseMic(null, [], ctx);
      throw e;
    }
    const now = Date.now();
    const cap: Capture = {
      ctx,
      stream,
      nodes: [],
      media: null,
      chunks: [],
      last: now,
      silentSince: 0,
      mutedSince: 0,
    };
    try {
      const source = ctx.createMediaStreamSource(stream);
      // The listening runs into a stream that goes nowhere, never to the speakers: on some phones any
      // path to the speakers, even a silent one, lets the reader hear their own voice back.
      let sink: AudioNode;
      try {
        sink = ctx.createMediaStreamDestination();
      } catch {
        const mute = ctx.createGain();
        mute.gain.value = 0;
        mute.connect(ctx.destination);
        sink = mute;
      }
      const node = (await module) ? this.worklet(ctx, cap) : this.processor(ctx, cap);
      source.connect(node);
      node.connect(sink);
      cap.nodes = [source, node, sink];
      await running(ctx);
    } catch (e) {
      releaseMic(stream, cap.nodes, ctx);
      throw e;
    }
    // A call or another app takes the microphone («mute»), or it goes away for good («ended»).
    const track = stream.getAudioTracks()[0];
    if (track) {
      if (track.muted) cap.mutedSince = now;
      track.onmute = () => (cap.mutedSince = Date.now());
      track.onunmute = () => {
        cap.mutedSince = 0;
        cap.last = Date.now();
      };
      track.onended = () => void this.reopen(cap);
    }
    this.record(cap);
    return cap;
  }

  private worklet(ctx: AudioContext, cap: Capture): AudioNode {
    const w = new AudioWorkletNode(ctx, "hifz-capture");
    w.port.onmessage = (e: MessageEvent<Float32Array>) => this.block(cap, e.data);
    return w;
  }

  /** Older browsers: the same work on the page itself. */
  private processor(ctx: AudioContext, cap: Capture): AudioNode {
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
            this.block(cap, out);
            out = new Float32Array(1600);
            len = 0;
          }
        }
      }
    };
    return sp;
  }

  /** The compressed recording, to listen to later and to share. */
  private record(cap: Capture) {
    try {
      const type = recordingType();
      const m = new MediaRecorder(cap.stream, {
        ...(type ? { mimeType: type } : {}),
        audioBitsPerSecond: 32000,
      });
      m.ondataavailable = (e) => {
        if (e.data.size) cap.chunks.push(e.data);
      };
      const done = new Promise<Blob | null>((resolve) => {
        const end = () =>
          resolve(cap.chunks.length ? new Blob(cap.chunks, { type: m.mimeType || "audio/webm" }) : null);
        m.onstop = end;
        m.onerror = end;
      });
      m.start(1000);
      cap.media = m;
      this.recordings.push(done);
    } catch {
      cap.media = null;
      this.recordings.push(Promise.resolve(null));
    }
  }

  private release(cap: Capture) {
    const track = cap.stream.getAudioTracks()[0];
    if (track) track.onmute = track.onunmute = track.onended = null;
    try {
      if (cap.media && cap.media.state !== "inactive") cap.media.stop();
    } catch {
      // Already stopped: its recording was handed over then.
    }
    releaseMic(cap.stream, cap.nodes, cap.ctx);
  }

  private block(cap: Capture, b: Float32Array) {
    if (cap !== this.cap || !this.on) return;
    const now = Date.now();
    cap.last = now;
    const level = loudness(b);
    // Pure silence is a microphone that is not really open: a real one always has some noise.
    if (level < 1e-6) cap.silentSince ||= now;
    else {
      cap.silentSince = 0;
      this.deaf = 0;
      if (!cap.mutedSince) this.tell({ mic: null });
    }
    let peak = 0;
    for (let i = 0; i < b.length; i += 4) peak = Math.max(peak, Math.abs(b[i]!));
    this.ev.level(peak);
    const at = this.ev.now();
    this.tape.push(b, at, level);
    this.seg.push(b, at);
    this.ev.passed(b.length / RATE);
  }

  /** Twice a second: is sound still coming? */
  private check() {
    const cap = this.cap;
    if (!cap || !this.on || this.reopening) return;
    const now = Date.now();
    if (cap.mutedSince) {
      this.tell({ mic: "interrupted" });
      if (now - cap.mutedSince > MUTED_MS && !document.hidden) void this.reopen(cap);
      return;
    }
    const still = now - cap.last;
    if (still > 1000) void cap.ctx.resume().catch(() => undefined);
    if (still > STALL_MS || (cap.silentSince && now - cap.silentSince > STALL_MS)) void this.reopen(cap);
  }

  /** Opens the microphone again after it stopped giving sound. */
  private async reopen(old: Capture) {
    if (this.reopening || old !== this.cap || !this.on) return;
    this.reopening = true;
    const turn = this.turn;
    this.tell({ mic: old.mutedSince ? "interrupted" : "reconnecting" });
    this.ev.level(0);
    if (old.silentSince) this.deaf++;
    // What was said before the cut is checked at once.
    this.seg.flush();
    this.cap = null;
    this.release(old);
    let code: FailCode = this.deaf > 2 ? "deaf" : "start";
    if (this.deaf <= 2)
      for (const wait of TRIES) {
        await new Promise((r) => setTimeout(r, wait));
        if (turn !== this.turn) break;
        try {
          const cap = await this.capture(10_000);
          if (turn !== this.turn) this.release(cap);
          else this.cap = cap;
          break;
        } catch (e) {
          code = micError(e);
          if (code === "denied" && !document.hidden) break;
        }
      }
    this.reopening = false;
    if (turn !== this.turn || this.cap) return;
    this.on = false;
    clearInterval(this.watch);
    this.ev.failed(code);
  }
}
