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

/** After a recording: nodes disconnected, the microphone released, the context closed. */
export function releaseMic(stream: MediaStream | null, nodes: AudioNode[]) {
  for (const n of nodes) {
    try {
      n.disconnect();
    } catch {
      /* already disconnected */
    }
  }
  stream?.getTracks().forEach((t) => t.stop());
  const ctx = shared;
  shared = null;
  if (ctx && ctx.state !== "closed") void ctx.close().catch(() => undefined);
}

/** getUserMedia that gives up after `ms` (it can hang on some phones), so the page can say so. */
export function openMic(ms = 10000): Promise<MediaStream> {
  return Promise.race([
    navigator.mediaDevices.getUserMedia({
      // Recitation is melodic: noise suppression and echo cancellation (made for calls) can blur it.
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true, channelCount: 1 },
    }),
    new Promise<MediaStream>((_, reject) => setTimeout(() => reject(new Error("mic timeout")), ms)),
  ]);
}
