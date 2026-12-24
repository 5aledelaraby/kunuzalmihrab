import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LiveSession, type LiveEvents } from "../../src/scripts/hifz/session";
import { fakeRecognition, type Kind } from "./fake-recognition";
import { installMic } from "./fake-mic";

const passage = "قل هو الله احد الله الصمد لم يلد ولم يولد ولم يكن له كفوا احد".split(" ");
const ev: LiveEvents = { update() {}, change() {} };
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const right = (s: LiveSession) => s.aligner.states.filter((x) => x === "ok").length;

beforeEach(() => void vi.useFakeTimers());
afterEach(async () => {
  // The last round lets go of the microphone.
  await pass(2000);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function setup(kind: Kind, userAgent = "test") {
  const mic = installMic();
  const rec = fakeRecognition(kind);
  Object.assign(window as object, { webkitSpeechRecognition: rec.Rec });
  Object.assign(navigator as object, { userAgent });
  // The AI hears what the reader says into the microphone.
  const answers: string[] = [];
  vi.stubGlobal("fetch", async () => {
    const words = (answers.shift() ?? "").split(" ").filter(Boolean);
    const body = {
      text: words.join(" "),
      speech: 1,
      words: words.map((w, i) => [w, i * 0.4, i * 0.4 + 0.3]),
    };
    return new Response(JSON.stringify(body));
  });
  return { mic, rec, answers };
}

describe("the browser's own recognition", () => {
  it("goes on through the reader's silences", async () => {
    const { rec } = setup("chrome");
    const s = new LiveSession(passage, ev, "browser");
    s.start();
    await pass(100);
    for (const phrase of ["قل هو الله احد", "الله الصمد", "لم يلد ولم يولد"]) {
      rec.say(phrase);
      await pass(7000);
    }
    expect(right(s)).toBe(10);
    expect(s.phase).toBe("listening");
    expect(s.engine).toBe("browser");
    expect(rec.maxOpen).toBe(1);
    s.cancel();
  });

  it("another passage opened in the middle waits until the microphone is let go of", async () => {
    const { rec } = setup("chrome");
    for (const next of ["browser", "ai", "browser"] as const) {
      const first = new LiveSession(passage, ev, "browser");
      first.start();
      await pass(100);
      first.cancel();
      const second = new LiveSession(passage, ev, next);
      second.start();
      await pass(2000);
      expect(second.phase).toBe("listening");
      expect(second.engine).toBe(next);
      expect(rec.open).toBe(next === "browser" ? 1 : 0);
      second.cancel();
      await pass(100);
    }
    expect(rec.maxOpen).toBe(1);
  });

  it("on iPhone, where only the first round hears, the AI takes over and nothing is lost", async () => {
    const { mic, rec, answers } = setup("iphone", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)");
    const s = new LiveSession(passage, ev, "browser");
    s.start();
    await pass(100);
    // Safari shows the words but never marks them final.
    rec.say("قل هو الله احد");
    expect(right(s)).toBe(4);
    await pass(5200);
    expect(s.engine).toBe("ai");
    expect(right(s)).toBe(4);
    expect(rec.rounds).toBe(1);
    answers.push("الله الصمد لم يلد", "ولم يولد");
    mic.mode = "voice";
    await pass(3000);
    mic.mode = "quiet";
    await pass(1000);
    mic.mode = "voice";
    await pass(3000);
    mic.mode = "quiet";
    await pass(1500);
    expect(right(s)).toBe(10);
    expect(s.phase).toBe("listening");
    s.cancel();
    expect(mic.live).toBe(0);
  });

  it.each(["blocked", "offline"] as const)(
    "when every start is refused (%s) it does not insist",
    async (kind) => {
      const { rec, mic } = setup(kind);
      const s = new LiveSession(passage, ev, "browser");
      s.start();
      await pass(5000);
      expect(s.engine).toBe("ai");
      expect(s.phase).toBe("listening");
      expect(rec.rounds).toBeLessThanOrEqual(3);
      expect(mic.live).toBe(1);
      s.cancel();
    },
  );

  it("when it freezes without a word, the AI takes over", async () => {
    setup("frozen");
    const s = new LiveSession(passage, ev, "browser");
    s.start();
    await pass(60_000);
    expect(s.engine).toBe("ai");
    expect(s.phase).toBe("listening");
    s.cancel();
  });

  it("keeps the last words said before a pause", async () => {
    const { rec } = setup("chrome");
    const s = new LiveSession(passage, ev, "browser");
    s.start();
    await pass(100);
    rec.say("قل هو الله احد الله", false);
    s.pause();
    await pass(2000);
    expect(right(s)).toBe(5);
    s.start();
    await pass(100);
    rec.say("الصمد");
    expect(right(s)).toBe(6);
    s.cancel();
  });

  it("a fast stop and start never opens two rounds at once", async () => {
    const { rec } = setup("chrome");
    const s = new LiveSession(passage, ev, "browser");
    for (let i = 0; i < 21; i++) {
      s.toggle();
      await pass((i * 37) % 90);
    }
    await pass(3000);
    expect(s.phase).toBe("listening");
    expect(rec.open).toBe(1);
    expect(rec.maxOpen).toBe(1);
    s.cancel();
    await pass(2000);
    expect(rec.open).toBe(0);
  });
});
