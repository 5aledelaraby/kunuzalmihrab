/**
 * Microphone capture helpers (memorization and the tajweed checker).
 * The worklet gets a time limit and getUserMedia too, so the record button never waits forever.
 */
type AC = typeof AudioContext;

const audioContextClass = (): AC | undefined =>
  typeof window === "undefined"
    ? undefined
    : window.AudioContext || (window as unknown as { webkitAudioContext?: AC }).webkitAudioContext;

let shared: AudioContext | null = null;
let worklet: Promise<boolean> | null = null;
let workletFor: AudioContext | null = null;

/**
 * A fresh audio context for each recording, made inside the tap that starts it (the previous one
 * is closed). On iPhone a kept context fed silence to the next recording once the microphone had
 * been released, and a new context could leave addModule waiting: so the worklet gets 3 s and
 * the ScriptProcessor path takes over after that.
 */
export function micContext(): AudioContext | null {
  const Ctx = audioContextClass();
  if (!Ctx) return null;
  if (shared && shared.state !== "closed") void shared.close().catch(() => undefined);
  shared = new Ctx();
  void shared.resume().catch(() => undefined);
  return shared;
}

/** Whether the 16 kHz capture worklet is ready on this context; false after 3 s or on failure. */
export function captureWorklet(ctx: AudioContext): Promise<boolean> {
  if (workletFor !== ctx) {
    workletFor = ctx;
    worklet = ctx.audioWorklet
      ? Promise.race([
          ctx.audioWorklet.addModule("/hifz-capture.js").then(
            () => true,
            () => false,
          ),
          new Promise<boolean>((r) => setTimeout(() => r(false), 3000)),
        ])
      : Promise.resolve(false);
  }
  return worklet!;
}

/** Once the nodes are connected: make sure the context runs (iPhone may leave it suspended). */
export async function running(ctx: AudioContext) {
  if (ctx.state !== "running")
    await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 1500))]).catch(() => undefined);
}

/**
 * After a recording: nodes disconnected, the microphone released, the context closed (the one
 * given, or the latest one made: a recording that ends late never closes the next one's).
 */
export function releaseMic(
  stream: MediaStream | null,
  nodes: AudioNode[],
  ctx: AudioContext | null = shared,
) {
  for (const n of nodes) {
    try {
      n.disconnect();
    } catch {
      /* already disconnected */
    }
  }
  stream?.getTracks().forEach((t) => t.stop());
  if (ctx === shared) shared = null;
  if (ctx && ctx.state !== "closed") void ctx.close().catch(() => undefined);
}

/**
 * The browser's own speech recognition keeps the microphone until its round has really ended:
 * whatever opens one next waits for that, or a phone gives it silence.
 */
let held: Promise<unknown> | null = null;
export function holdMic(until: Promise<unknown>) {
  const all = Promise.all([held, until]).then(() => {
    if (held === all) held = null;
  });
  held = all;
}
/** Null when the microphone is free now, else a promise that it will be. */
export const micFree = () => held;

/** On iPhone a recognition round may be kept waiting (hifz/phone.ts): it makes room when asked. */
let makeRoom: () => void = () => undefined;
export const lendMic = (f: () => void) => void (makeRoom = f);
export const freeMic = () => makeRoom();

/** Hears with a round that is already open, when there is one; what it returns stops hearing. */
type Keeper = (said: (sure: string[], interim: string[]) => void, failed: () => void) => (() => void) | null;
let keeper: Keeper = () => null;
export const keepRound = (f: Keeper) => void (keeper = f);
export const hearWithRound: Keeper = (said, failed) => keeper(said, failed);

/**
 * getUserMedia that gives up after `ms` (it can hang on some phones), so the page can say so. A
 * microphone that opens after that is closed at once.
 */
export function openMic(ms = 10000): Promise<MediaStream> {
  return new Promise((resolve, reject) => {
    let over = false;
    const timer = setTimeout(() => {
      over = true;
      reject(new Error("mic timeout"));
    }, ms);
    const ask = () =>
      navigator.mediaDevices.getUserMedia({
        // Recitation is melodic: noise suppression and echo cancellation (made for calls) can blur it.
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true, channelCount: 1 },
      });
    makeRoom();
    const free = micFree();
    (free ? free.then(ask) : ask()).then(
      (stream) => {
        clearTimeout(timer);
        if (over) stream.getTracks().forEach((t) => t.stop());
        else resolve(stream);
      },
      (e: unknown) => {
        clearTimeout(timer);
        reject(e as Error);
      },
    );
  });
}
