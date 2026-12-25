/** The search by voice: one phrase, the surah that was playing, and the iPhone's own way of listening. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type * as MicAudio from "../../src/lib/mic-audio";
import type * as Phone from "../../src/scripts/hifz/phone";
import { hearsOnce } from "../../src/lib/web-speech";
import { Phrase } from "../../src/scripts/voice-clip";
import type * as Voice from "../../src/scripts/voice-search";
import { fakeRecognition, type Kind } from "./fake-recognition";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1";
const CHROME =
  "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140 Safari/537.36";
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

let rec: ReturnType<typeof fakeRecognition>;
let player: { dataset: { status: string } };
let voice: typeof Voice;
let phone: typeof Phone;
let mic: typeof MicAudio;
let controls: string[];

async function load(kind: Kind) {
  vi.useFakeTimers();
  rec = fakeRecognition(kind);
  player = { dataset: { status: "paused" } };
  controls = [];
  const win = Object.assign(new EventTarget(), {
    webkitSpeechRecognition: rec.Rec,
    speechSynthesis: rec.voice,
  });
  win.addEventListener("kunuz:control", (e) =>
    controls.push((e as CustomEvent<{ action: string }>).detail.action),
  );
  const kept: Record<string, string> = {};
  vi.stubGlobal("window", win);
  vi.stubGlobal(
    "document",
    Object.assign(new EventTarget(), {
      hidden: false,
      documentElement: { lang: "ar" },
      querySelector: () => player,
    }),
  );
  vi.stubGlobal("navigator", {
    userAgent: kind === "iphone" ? IPHONE : CHROME,
    maxTouchPoints: 0,
    onLine: true,
  });
  vi.stubGlobal("SpeechSynthesisUtterance", rec.Utterance);
  vi.stubGlobal("sessionStorage", {
    getItem: (k: string) => kept[k] ?? null,
    setItem: (k: string, v: string) => void (kept[k] = v),
  });
  vi.resetModules();
  voice = await import("../../src/scripts/voice-search");
  phone = await import("../../src/scripts/hifz/phone");
  mic = await import("../../src/lib/mic-audio");
  phone.setCue("تفضّل، تابع القراءة", "ar");
}
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** A press on the microphone, and what comes of it. */
function press() {
  const got = {
    listening: false,
    words: [] as string[],
    final: "",
    problem: undefined as string | null | undefined,
  };
  const search = new voice.VoiceSearch({
    listening: () => (got.listening = true),
    heard: (guesses, final) => (final ? (got.final = guesses[0]!) : got.words.push(guesses[0]!)),
    done: (problem) => (got.problem = problem),
    thinking() {},
  });
  return { got, search };
}
/** A recitation on the live recitation's page; `heard` fills as it is read. */
async function recite() {
  const heard: string[] = [];
  const listener = new phone.PhoneListener(
    {
      now: () => 0,
      passed() {},
      heard: (ws) => heard.push(...ws.map((x) => x.w)),
      interim() {},
      lost() {},
      level() {},
      waiting() {},
      trouble() {},
      failed() {},
    },
    () => ({ heard: [], words: [] }),
  );
  void listener.open();
  await pass(4000);
  return { heard, listener };
}

describe("in Chrome", () => {
  beforeEach(() => load("chrome"));

  it("hears one phrase, stops, and tries again as often as asked", async () => {
    for (const name of ["الحصري", "المنشاوي"]) {
      const { got } = press();
      await pass(50);
      expect(got.listening).toBe(true);
      rec.say("ال", false);
      expect(got.words).toEqual(["ال"]);
      rec.say(name);
      await pass(100);
      expect([got.final, got.problem]).toEqual([name, null]);
      expect(rec.open).toBe(0);
    }
    expect(rec.voice.said).toEqual([]);
  });

  it("takes a phrase never marked final once its words stay the same", async () => {
    const { got } = press();
    await pass(50);
    rec.say("السديس", false);
    await pass(1000);
    expect(got.problem).toBeUndefined();
    await pass(1000);
    expect([got.final, got.problem]).toEqual(["السديس", null]);
  });

  it("makes a playing surah wait, and lets it go on when the microphone is free", async () => {
    player.dataset.status = "playing";
    const { search } = press();
    expect(controls).toEqual(["pause"]);
    expect(search.holdsPlayer).toBe(true);
    await pass(50);
    rec.say("الحصري");
    expect(controls).toEqual(["pause"]);
    await pass(100);
    expect(controls).toEqual(["pause", "play"]);
    expect(search.holdsPlayer).toBe(false);
  });

  it("leaves a paused surah paused, and one that a recitation took the turn from too", async () => {
    press().search.cancel();
    await pass(100);
    expect(controls).toEqual([]);
    player.dataset.status = "playing";
    let stop: (() => void) | null = null;
    window.addEventListener("kunuz:voice", (e) => {
      stop ??= (e as CustomEvent<{ stop: () => void }>).detail.stop;
    });
    const { got } = press();
    await pass(50);
    stop!();
    await pass(100);
    expect(got.problem).toBeNull();
    expect(controls).toEqual(["pause"]);
    expect(rec.open).toBe(0);
  });

  it("says when nothing was said, and a second press ends it", async () => {
    const first = press();
    await pass(6000);
    expect(first.got.problem).toBe("silent");
    const second = press();
    await pass(50);
    rec.say("مشاري", false);
    second.search.stop();
    expect([second.got.final, second.got.problem]).toEqual(["مشاري", null]);
    await pass(100);
    expect(rec.open).toBe(0);
  });

  it("says when the browser does not offer it here", async () => {
    await load("blocked");
    const { got } = press();
    await pass(50);
    expect(got.problem).toBe("unavailable");
    expect(mic.micFree()).toBeNull();
  });
});

describe("on iPhone", () => {
  beforeEach(() => load("iphone"));

  it("shares the round that the live recitation keeps open, and gives it back", async () => {
    const first = await recite();
    rec.say("قل");
    first.listener.close();
    const { got } = press();
    await pass(800);
    expect(got.listening).toBe(true);
    rec.say("المنشاوي");
    await pass(2000);
    expect(got.final).toBe("المنشاوي");
    const again = await recite();
    rec.say("هو");
    again.listener.close();
    expect([first.heard, again.heard]).toEqual([["قل"], ["هو"]]);
    expect([rec.rounds, rec.voice.said]).toEqual([1, []]);
  });

  it("leaves the browser's one good round to the recitation", async () => {
    const { got } = press();
    await pass(100);
    // No Web Audio here to record with: it says so, and has not touched the recognition.
    expect(got.problem).toBe("unavailable");
    expect(rec.rounds).toBe(0);
    const { heard, listener } = await recite();
    rec.say("قل");
    listener.close();
    expect(heard).toEqual(["قل"]);
    expect(rec.voice.said).toEqual([]);
  });
});

describe("which devices hear only once", () => {
  const says = (userAgent: string, maxTouchPoints: number) => {
    vi.stubGlobal("navigator", { userAgent, maxTouchPoints });
    return hearsOnce();
  };
  const like = (system: string, end: string) =>
    `Mozilla/5.0 (${system}) AppleWebKit/605.1.15 (KHTML, like Gecko) ${end}`;
  const PHONE = "iPhone; CPU iPhone OS 18_7 like Mac OS X";
  const MAC = "Macintosh; Intel Mac OS X 10_15_7";

  it("an iPhone, also when its browser says it is a computer", () => {
    expect(says(IPHONE, 5)).toBe(true);
    expect(says(like(PHONE, "CriOS/143.0.7499.92 Mobile/15E148 Safari/604.1"), 5)).toBe(true);
    // Chrome with the desktop site asked for, then Safari with it.
    expect(says(like(MAC, "CriOS/143 Version/11.1.1 Safari/605.1.15"), 5)).toBe(true);
    expect(says(like(MAC, "Version/27.2 Safari/605.1.15"), 5)).toBe(true);
  });

  it("not an older iPhone, a Mac or another computer", () => {
    expect(says(like(PHONE, "Version/26.5 Mobile/15E148 Safari/604.1"), 5)).toBe(false);
    expect(says(like(MAC, "Version/26.5 Safari/605.1.15"), 5)).toBe(false);
    expect(says(like(MAC, "Version/27.2 Safari/605.1.15"), 0)).toBe(false);
    expect(says(CHROME, 10)).toBe(false);
  });
});

describe("a recorded phrase", () => {
  /** How long it listens (blocks of 100 ms), and the blocks it sends. */
  function heard(level: (block: number) => number) {
    const phrase = new Phrase();
    let n = 0;
    while (!phrase.add(level(n++)));
    return { n, sent: phrase.range() };
  }
  const between = (a: number, b: number, voice: number, room: number) => (i: number) =>
    i >= a && i < b ? voice : room;

  it("ends at the pause after the words, and only the words are sent", () => {
    expect(heard(between(8, 20, 0.08, 0.003))).toEqual({ n: 29, sent: [5, 23] });
    expect(heard(between(8, 20, 0.012, 0.002)).sent).toEqual([5, 23]);
    expect(heard(between(8, 20, 0.09, 0.03)).sent).toEqual([5, 23]);
  });
  it("is found when it begins at once", () => {
    expect(heard(between(0, 12, 0.08, 0.003)).sent).toEqual([0, 15]);
  });
  it("is a few seconds long at most", () => {
    expect(heard(() => 0.08)).toEqual({ n: 70, sent: [0, 70] });
    expect(heard((i) => (i % 10 > 6 ? 0.004 : 0.08)).n).toBe(60);
  });
  it("is not sent when nobody spoke", () => {
    expect(heard(() => 0.001)).toEqual({ n: 70, sent: null });
  });
});
