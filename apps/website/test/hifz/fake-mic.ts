/**
 * A stand-in for the phone's microphone and Web Audio, for the tests of the AI listener. It gives a
 * block of 100 ms at a time on the test's clock, and can do what phones do: be taken by a call,
 * end, give pure silence, stop giving anything, never answer, or be refused.
 */
import { vi } from "vitest";

type Mode = "voice" | "quiet" | "zeros" | "stalled";

export interface FakeMic {
  mode: Mode;
  /** What getUserMedia does next. */
  answer: "allow" | "deny" | "none" | "never";
  askMs: number;
  opened: number;
  /** Microphones open now, and the most at once. */
  live: number;
  maxLive: number;
  mute(): void;
  unmute(): void;
  end(): void;
  contexts: number;
  uninstall(): void;
}

export function installMic(): FakeMic {
  interface Track {
    kind: "audio";
    muted: boolean;
    readyState: "live" | "ended";
    onmute: (() => void) | null;
    onunmute: (() => void) | null;
    onended: (() => void) | null;
    stop(): void;
  }
  let current: Track | null = null;
  const mic: FakeMic = {
    mode: "quiet",
    answer: "allow",
    askMs: 50,
    opened: 0,
    live: 0,
    maxLive: 0,
    contexts: 0,
    mute() {
      if (current) current.muted = true;
      current?.onmute?.();
    },
    unmute() {
      if (current) current.muted = false;
      current?.onunmute?.();
    },
    end() {
      const t = current;
      if (!t || t.readyState === "ended") return;
      t.readyState = "ended";
      mic.live--;
      t.onended?.();
    },
    uninstall: () => vi.unstubAllGlobals(),
  };
  const track = (): Track => {
    const t: Track = {
      kind: "audio",
      muted: false,
      readyState: "live",
      onmute: null,
      onunmute: null,
      onended: null,
      stop() {
        if (t.readyState === "ended") return;
        t.readyState = "ended";
        mic.live--;
      },
    };
    mic.opened++;
    mic.live++;
    mic.maxLive = Math.max(mic.maxLive, mic.live);
    current = t;
    return t;
  };
  const getUserMedia = () =>
    new Promise((resolve, reject) => {
      if (mic.answer === "never") return;
      setTimeout(() => {
        if (mic.answer === "deny") return reject(Object.assign(new Error("no"), { name: "NotAllowedError" }));
        if (mic.answer === "none") return reject(Object.assign(new Error("no"), { name: "NotFoundError" }));
        const t = track();
        resolve({ getTracks: () => [t], getAudioTracks: () => [t] });
      }, mic.askMs);
    });
  class Ctx {
    sampleRate = 16000;
    state = "running";
    destination = {};
    private timer: ReturnType<typeof setInterval> | undefined;
    private track: Track | null = null;
    private n = 0;
    constructor() {
      mic.contexts++;
    }
    resume = async () => undefined;
    close = async () => {
      clearInterval(this.timer);
      this.state = "closed";
    };
    createMediaStreamSource(s: { getAudioTracks(): Track[] }) {
      this.track = s.getAudioTracks()[0]!;
      return { connect() {}, disconnect() {} };
    }
    createMediaStreamDestination() {
      return { connect() {}, disconnect() {} };
    }
    createScriptProcessor() {
      const node = {
        onaudioprocess: null as null | ((e: unknown) => void),
        connect() {},
        disconnect: () => clearInterval(this.timer),
      };
      this.timer = setInterval(() => {
        const t = this.track;
        if (!t || t.readyState === "ended" || t.muted || mic.mode === "stalled") return;
        const b = new Float32Array(1600);
        this.n++;
        // Syllables: louder and softer several times a second.
        const amp = mic.mode === "voice" ? 0.05 + 0.15 * Math.abs(Math.sin(this.n * 1.3)) : 0.001;
        if (mic.mode !== "zeros") for (let i = 0; i < b.length; i++) b[i] = amp * Math.sin(i / 3);
        node.onaudioprocess?.({ inputBuffer: { getChannelData: () => b } });
      }, 100);
      return node;
    }
  }
  vi.stubGlobal("window", { AudioContext: Ctx });
  vi.stubGlobal("navigator", {
    mediaDevices: { getUserMedia },
    userAgent: "test",
    onLine: true,
    maxTouchPoints: 0,
  });
  vi.stubGlobal("document", { hidden: false });
  return mic;
}
