import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type * as MicAudio from "../../src/lib/mic-audio";
import type * as Phone from "../../src/scripts/hifz/phone";
import type { LiveSession as Session, LiveEvents } from "../../src/scripts/hifz/session";
import { fakeRecognition } from "./fake-recognition";
import { installMic } from "./fake-mic";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1";
const w = (t: string) => t.split(" ");
const ikhlas = w("قل هو الله احد الله الصمد لم يلد ولم يولد ولم يكن له كفوا احد");
const falaq = w(
  "قل اعوذ برب الفلق من شر ما خلق ومن شر غاسق اذا وقب ومن شر النفاثات في العقد ومن شر حاسد اذا حسد",
);
const nas = w(
  "قل اعوذ برب الناس ملك الناس اله الناس من شر الوسواس الخناس الذي يوسوس في صدور الناس من الجنة والناس",
);
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const right = (s: Session) => s.aligner.states.filter((x) => x === "ok").length;
const wrong = (s: Session) => s.aligner.states.filter((x) => x === "wrong" || x === "missing").length;

let LiveSession: typeof Session;
let openMic: typeof MicAudio.openMic;
let phone: typeof Phone;
let rec: ReturnType<typeof fakeRecognition>;
let mic: ReturnType<typeof installMic>;
let kept: Record<string, string>;

beforeEach(async () => {
  vi.useFakeTimers();
  mic = installMic();
  rec = fakeRecognition("iphone");
  kept = {};
  Object.assign(window as object, { webkitSpeechRecognition: rec.Rec, speechSynthesis: rec.voice });
  vi.stubGlobal("SpeechSynthesisUtterance", rec.Utterance);
  vi.stubGlobal("sessionStorage", {
    getItem: (k: string) => kept[k] ?? null,
    setItem: (k: string, v: string) => void (kept[k] = v),
  });
  Object.assign(navigator as object, { userAgent: IPHONE, onLine: true });
  await load();
});
afterEach(async () => {
  phone.letGo();
  await pass(3000);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
/** The page loaded (again) in the same tab. */
async function load() {
  vi.resetModules();
  phone = await import("../../src/scripts/hifz/phone");
  ({ LiveSession } = await import("../../src/scripts/hifz/session"));
  ({ openMic } = await import("../../src/lib/mic-audio"));
  phone.setCue("تفضّل", "ar");
}

/** Says these words a few at a time, with a pause after each few as in recitation. */
async function recite(words: string[], step = 4, pause = 1500) {
  for (let i = 0; i < words.length; i += step) {
    for (const x of words.slice(i, i + step)) {
      rec.say(x);
      await pass(300);
    }
    await pass(pause);
  }
}
const session = (words: string[], ev: Partial<LiveEvents> = {}) =>
  new LiveSession(words, { update() {}, change() {}, ...ev });

describe("«فوري» on iPhone", () => {
  it("is the way it starts with, and nothing goes to the AI", async () => {
    const s = session(ikhlas);
    expect(s.engine).toBe("browser");
    s.start();
    await pass(100);
    await recite(ikhlas);
    expect(right(s)).toBe(ikhlas.length);
    expect(mic.live).toBe(0);
    s.cancel();
  });

  it("three surahs one after another are heard by the one round", async () => {
    let rounds = 0;
    for (const words of [ikhlas, falaq, nas]) {
      const s: Session = session(words, { complete: () => void s.finish() });
      if (rounds++) phone.carryOn();
      s.start();
      await pass(50);
      expect(s.phase).toBe("listening");
      await recite(words);
      await pass(2000);
      expect(s.phase).toBe("done");
      expect([right(s), wrong(s)]).toEqual([words.length, 0]);
    }
    expect(rec.rounds).toBe(1);
    expect(rec.voice.said).toEqual([]);
  });

  it("what is said of the next surah before the last one is over is not lost", async () => {
    const first: Session = session(ikhlas, { complete: () => void first.finish() });
    first.start();
    await pass(50);
    await recite(ikhlas, 4, 400);
    // No pause: the next surah begins at once, and again while the page is changing.
    for (const x of falaq.slice(0, 2)) {
      rec.say(x);
      await pass(300);
    }
    await pass(1500);
    expect(first.phase).toBe("done");
    for (const x of falaq.slice(2, 5)) {
      rec.say(x);
      await pass(200);
    }
    const second = session(falaq);
    second.begin(first.aligner.beyond());
    phone.carryOn();
    second.start();
    await pass(100);
    await recite(falaq.slice(5));
    expect([right(second), wrong(second)]).toEqual([falaq.length, 0]);
    second.cancel();
  });

  it("a pause keeps the round, and what is said meanwhile is not taken for recitation", async () => {
    const s = session(ikhlas);
    s.start();
    await pass(50);
    await recite(ikhlas.slice(0, 6));
    s.pause();
    await recite(w("السلام عليكم كيف الحال"));
    await pass(30_000);
    s.start();
    await pass(50);
    expect(s.phase).toBe("listening");
    await recite(ikhlas.slice(6));
    expect([right(s), wrong(s)]).toEqual([ikhlas.length, 0]);
    expect(rec.rounds).toBe(1);
    s.cancel();
  });

  it("any order of fast presses leaves one round, and it hears", async () => {
    const s = session(ikhlas);
    for (let i = 0; i < 25; i++) {
      s.toggle();
      await pass((i * 37) % 120);
    }
    await pass(500);
    expect(s.phase).toBe("listening");
    expect(rec.rounds).toBe(1);
    await recite(ikhlas);
    expect(right(s)).toBe(ikhlas.length);
    s.cancel();
  });

  it("the microphone is let go of when nobody recites, and at once for another recording", async () => {
    const s = session(ikhlas);
    s.start();
    await pass(50);
    s.pause();
    await pass(80_000);
    expect(rec.open).toBe(1);
    await pass(20_000);
    expect(rec.open).toBe(0);

    s.start();
    await pass(3000);
    s.cancel();
    expect(rec.open).toBe(1);
    const stream = openMic();
    await pass(200);
    (await stream).getTracks().forEach((t) => t.stop());
    expect(rec.open).toBe(0);
  });

  it("a new round is announced by voice first, also after the page is loaded again", async () => {
    const s = session(ikhlas);
    s.start();
    await pass(50);
    await recite(ikhlas.slice(0, 4));
    s.pause("away");
    phone.letGo();
    await pass(3000);
    expect(rec.open).toBe(0);
    s.start();
    expect(rec.voice.said).toEqual(["تفضّل"]);
    expect(s.phase).toBe("opening");
    await pass(2100);
    expect(s.phase).toBe("listening");
    await recite(ikhlas.slice(4, 8));
    expect(right(s)).toBe(8);
    s.cancel();
    phone.letGo();
    await pass(3000);

    await load();
    const again = session(ikhlas);
    again.start();
    await pass(2100);
    expect(rec.voice.said.length).toBe(2);
    await recite(ikhlas.slice(0, 4));
    expect(right(again)).toBe(4);
    again.cancel();
  });

  it("a round ended by a call goes on by itself with a new one", async () => {
    const s = session(ikhlas);
    s.start();
    await pass(50);
    await recite(ikhlas.slice(0, 6));
    rec.cut();
    await pass(50);
    expect(s.phase).toBe("listening");
    expect(s.trouble).toBe("reconnecting");
    await pass(2500);
    await recite(ikhlas.slice(6));
    expect([right(s), wrong(s)]).toEqual([ikhlas.length, 0]);
    expect(s.trouble).toBe(null);
    s.cancel();
  });

  it("when a round hears nothing it says so, and one press tries again; the place is kept", async () => {
    rec.cueHeals = false;
    const s = session(ikhlas);
    s.start();
    await pass(50);
    await recite(ikhlas.slice(0, 4));
    rec.cut();
    await pass(3000);
    await recite(ikhlas.slice(4, 6), 2, 9000);
    expect(s.trouble).toBe("quiet");
    expect(s.phase).toBe("listening");
    expect(s.engine).toBe("browser");
    rec.cueHeals = true;
    s.renew();
    await pass(4000);
    expect(rec.maxOpen).toBe(1);
    await recite(ikhlas.slice(4));
    expect([right(s), wrong(s)]).toEqual([ikhlas.length, 0]);
    s.cancel();
  });

  it("a round that went deaf while it waited is noticed within seconds of going on", async () => {
    const s = session(ikhlas);
    s.start();
    await pass(50);
    await recite(ikhlas.slice(0, 4));
    s.pause();
    await pass(5000);
    s.start();
    await pass(10_000);
    expect(s.trouble).toBe("quiet");
    // The words come after all: it was only a silence.
    await recite(ikhlas.slice(4, 8));
    expect(s.trouble).toBe(null);
    expect(right(s)).toBe(8);
    s.cancel();
  });

  it("before iOS 27 a new round needs no words first", async () => {
    Object.assign(navigator as object, { userAgent: IPHONE.replace("Version/27.2", "Version/26.5") });
    const s = session(ikhlas);
    s.start();
    await pass(50);
    s.pause();
    phone.letGo();
    await pass(2000);
    s.start();
    await pass(100);
    expect(rec.voice.said).toEqual([]);
    expect(s.phase).toBe("listening");
    s.cancel();
  });
});
