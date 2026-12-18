/**
 * Whether the recitation is playing right now. The player sends "kunuz:audio-time" several times
 * a second while it plays (components/player/AudioPlayer.tsx); background work that is not urgent
 * (syncing with Quran.com, saving the reading place) waits until it stops, so nothing competes
 * with the audio stream between ayahs.
 */
let last = 0;
if (typeof window !== "undefined") window.addEventListener("kunuz:audio-time", () => (last = Date.now()));

export const audioPlaying = (): boolean => Date.now() - last < 2500;

/** Runs `fn` now, or once the recitation has stopped (checked every few seconds). */
export function whenAudioIdle(fn: () => void, every = 5000): void {
  if (!audioPlaying()) return fn();
  const id = window.setInterval(() => {
    if (audioPlaying()) return;
    window.clearInterval(id);
    fn();
  }, every);
}
