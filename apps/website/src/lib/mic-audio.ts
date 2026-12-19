/**
 * One audio context per page for the microphone (memorization and the tajweed checker).
 * On iPhone, a new AudioContext after a closed one could leave `audioWorklet.addModule` waiting
 * forever, so the record button did nothing from the second time on. The context is now kept
 * (suspended between recordings), the capture worklet is loaded once, and a worklet that does not
 * load in time falls back to the ScriptProcessor path instead of waiting.
 */
type AC = typeof AudioContext;

const audioContextClass = (): AC | undefined =>
  typeof window === "undefined"
    ? undefined
    : window.AudioContext || (window as unknown as { webkitAudioContext?: AC }).webkitAudioContext;

let shared: AudioContext | null = null;
let worklet: Promise<boolean> | null = null;

/** The page's audio context, made (or woken) inside the tap that starts recording. */
export function micContext(): AudioContext | null {
  const Ctx = audioContextClass();
  if (!Ctx) return null;
  if (!shared || shared.state === "closed") {
    shared = new Ctx();
    worklet = null;
  }
  void shared.resume().catch(() => undefined);
  return shared;
}

/** Whether the 16 kHz capture worklet is ready on this context; false after 3 s or on failure. */
export function captureWorklet(ctx: AudioContext): Promise<boolean> {
  worklet ??= ctx.audioWorklet
    ? Promise.race([
        ctx.audioWorklet.addModule("/hifz-capture.js").then(
          () => true,
          () => false,
        ),
        new Promise<boolean>((r) => setTimeout(() => r(false), 3000)),
      ])
    : Promise.resolve(false);
  return worklet;
}

/** Between recordings: the context sleeps (kept for the next time), the microphone is released. */
export function releaseMic(stream: MediaStream | null, nodes: AudioNode[]) {
  for (const n of nodes) {
    try {
      n.disconnect();
    } catch {
      /* already disconnected */
    }
  }
  stream?.getTracks().forEach((t) => t.stop());
  void shared?.suspend().catch(() => undefined);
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
