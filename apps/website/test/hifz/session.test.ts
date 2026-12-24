import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ListenError,
  type Engine,
  type FailCode,
  type Listener,
  type ListenerEvents,
} from "../../src/scripts/hifz/listener";
import { LiveSession, type LiveEvents, type MakeListener } from "../../src/scripts/hifz/session";

const passage = "قل هو الله احد الله الصمد لم يلد ولم يولد ولم يكن له كفوا احد".split(" ");

/** Listeners that open after a while, fail when told to, and say what the test says. */
function studio(supports: Record<Engine, boolean> = { ai: true, browser: true }) {
  const open = new Set<Fake>();
  const s = {
    openMs: 300,
    fail: {} as Partial<Record<Engine, FailCode>>,
    maxOpen: 0,
    made: [] as Engine[],
    open,
    ended: 0,
    switched: [] as Engine[],
    session: null as unknown as LiveSession,
  };
  class Fake implements Listener {
    private closed = false;
    private letGo: () => void = () => undefined;
    constructor(
      readonly engine: Engine,
      readonly ev: ListenerEvents,
    ) {
      s.made.push(engine);
    }
    async open() {
      await new Promise<void>((r) => {
        this.letGo = r;
        setTimeout(r, s.openMs);
      });
      if (this.closed) return;
      const code = s.fail[this.engine];
      if (code) throw new ListenError(code);
      open.add(this);
      s.maxOpen = Math.max(s.maxOpen, open.size);
    }
    close() {
      this.closed = true;
      open.delete(this);
      this.letGo();
    }
    async settled() {}
    destroy() {
      this.close();
    }
  }
  const make: MakeListener = (engine, ev) => new Fake(engine, ev);
  const ev: LiveEvents = {
    update() {},
    change() {},
    complete: () => s.ended++,
    switched: (to) => s.switched.push(to),
  };
  s.session = new LiveSession(passage, ev, "browser", supports, make);
  const say = (text: string) => {
    const l = [...open][0];
    const t = s.session.seconds;
    l?.ev.passed(1);
    l?.ev.heard(text.split(" ").map((w) => ({ w, t0: t, t1: t })));
  };
  const failNow = (code: FailCode) => [...open][0]?.ev.failed(code);
  return Object.assign(s, { say, failNow });
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe("a live session's buttons", () => {
  it("starts, pauses and goes on with the same button", async () => {
    const s = studio();
    expect(s.session.phase).toBe("idle");
    s.session.toggle();
    expect(s.session.phase).toBe("opening");
    await pass(400);
    expect(s.session.phase).toBe("listening");
    s.say("قل هو الله احد");
    s.session.toggle();
    expect(s.session.phase).toBe("paused");
    expect(s.open.size).toBe(0);
    s.session.toggle();
    await pass(400);
    expect(s.session.phase).toBe("listening");
    s.say("الله الصمد");
    expect(s.session.aligner.states.slice(0, 7).join(" ")).toBe("ok ok ok ok ok ok pending");
  });

  it("a fast double press while the microphone opens leaves it closed", async () => {
    const s = studio();
    s.session.toggle();
    s.session.toggle();
    expect(s.session.phase).toBe("paused");
    await pass(2000);
    expect(s.session.phase).toBe("paused");
    expect(s.open.size).toBe(0);
  });

  it("pressed again while the microphone is stuck opening, asks for it afresh", async () => {
    const s = studio();
    s.openMs = 1e9;
    s.session.toggle();
    await pass(5000);
    s.openMs = 100;
    s.session.toggle();
    s.session.toggle();
    expect(s.session.phase).toBe("opening");
    // The first request never answered; the fresh one is not made to wait for it.
    await pass(200);
    expect(s.made.length).toBe(2);
    expect(s.session.phase).toBe("listening");
  });

  it("leaving in the middle of opening never leaves a microphone open", async () => {
    const s = studio();
    s.session.start();
    await pass(100);
    s.session.cancel();
    await pass(2000);
    expect(s.open.size).toBe(0);
    expect(s.session.phase).toBe("done");
  });

  it("any order of presses, however fast, ends in the state of the last one", async () => {
    let seed = 20261225;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    for (let run = 0; run < 300; run++) {
      const s = studio();
      let engine: Engine = "browser";
      let said = 0;
      for (let k = 0; k < 25; k++) {
        const x = rnd();
        if (x < 0.4) s.session.toggle();
        else if (x < 0.5) s.session.pause("elsewhere");
        else if (x < 0.6) s.session.start();
        else if (x < 0.7) s.session.use((engine = rnd() < 0.5 ? "ai" : "browser"));
        else if (x < 0.75) s.session.peek();
        else if (x < 0.8) {
          s.session.pause("away");
          s.session.comeBack(60_000);
        } else if (s.open.size && said < 12) {
          s.say(passage.slice(said, said + 2).join(" "));
          said += 2;
        }
        expect(s.open.size).toBeLessThanOrEqual(1);
        if (rnd() < 0.5) await pass(rnd() * 500);
      }
      const last = rnd() < 0.5;
      if (last) s.session.start();
      else s.session.pause();
      await pass(5000);
      expect(s.maxOpen).toBeLessThanOrEqual(1);
      if (last) {
        expect(s.session.phase).toBe("listening");
        expect(s.open.size).toBe(1);
        expect([...s.open][0]!.engine).toBe(engine);
      } else {
        expect(["paused", "idle"]).toContain(s.session.phase);
        expect(s.open.size).toBe(0);
      }
      // Nothing recited was lost on the way.
      expect(s.session.aligner.states.filter((x) => x === "ok").length).toBe(said);
      s.session.cancel();
      expect(s.open.size).toBe(0);
    }
  });
});

describe("a live session goes on when a way of listening fails", () => {
  it("the AI's free day used up, it goes over to the browser's own and keeps the reader's place", async () => {
    const s = studio();
    s.session.use("ai");
    s.session.start();
    await pass(400);
    s.say("قل هو الله احد");
    s.failNow("quota");
    expect(s.session.phase).toBe("opening");
    await pass(400);
    expect(s.session.phase).toBe("listening");
    expect(s.session.engine).toBe("browser");
    expect(s.switched).toEqual(["browser"]);
    s.say("الله الصمد");
    expect(s.session.aligner.next()).toBe(6);
  });

  it("never goes over to the AI by itself, whatever fails", async () => {
    for (const code of ["deaf", "unavailable", "network", "start", "denied", "busy"] as const) {
      const s = studio();
      s.session.start();
      await pass(400);
      s.say("قل هو الله احد");
      s.failNow(code);
      await pass(1000);
      expect(s.session.phase).toBe("paused");
      expect(s.session.error).toBe(code);
      // One press goes on from the same place, the same way.
      s.session.toggle();
      await pass(400);
      expect(s.session.phase).toBe("listening");
      s.say("الله الصمد");
      expect(s.session.aligner.next()).toBe(6);
      expect(s.made).toEqual(["browser", "browser"]);
      s.session.cancel();
    }
  });

  it("without the browser's own, it says so and waits for the reader to choose", async () => {
    const s = studio({ ai: true, browser: false });
    s.session.start();
    await pass(1000);
    expect(s.session.phase).toBe("paused");
    expect(s.session.error).toBe("unavailable");
    expect(s.made).toEqual([]);
    s.session.use("ai");
    s.session.start();
    await pass(400);
    expect(s.session.phase).toBe("listening");
    expect(s.session.engine).toBe("ai");
  });

  it("stops and says why when neither works, and tries again when asked", async () => {
    const s = studio();
    s.session.use("ai");
    s.fail = { browser: "unavailable", ai: "quota" };
    s.session.start();
    await pass(1000);
    expect(s.session.phase).toBe("paused");
    expect(s.session.error).toBe("unavailable");
    expect(s.made).toEqual(["ai", "browser"]);
    s.fail = {};
    s.session.toggle();
    expect(s.session.error).toBeNull();
    await pass(400);
    expect(s.session.phase).toBe("listening");
  });

  it("a microphone taken by a call stays with the AI, for the reader to go on with", async () => {
    const s = studio();
    s.session.use("ai");
    s.session.start();
    await pass(400);
    s.say("قل هو الله احد");
    s.failNow("start");
    await pass(1000);
    expect(s.session.phase).toBe("paused");
    expect(s.session.error).toBe("start");
    expect(s.switched).toEqual([]);
    s.session.toggle();
    await pass(400);
    expect(s.session.phase).toBe("listening");
    expect(s.session.engine).toBe("ai");
    expect(s.session.aligner.next()).toBe(4);
  });

  it("a refused microphone is not asked for again by itself", async () => {
    const s = studio();
    s.session.use("ai");
    s.fail = { ai: "denied" };
    s.session.start();
    await pass(1000);
    expect(s.session.phase).toBe("paused");
    expect(s.session.error).toBe("denied");
    expect(s.made).toEqual(["ai"]);
  });

  it("goes on by itself after the screen was off, not after the reader paused", async () => {
    const s = studio();
    s.session.start();
    await pass(400);
    s.session.pause("away");
    await pass(30_000);
    s.session.comeBack(300_000);
    await pass(400);
    expect(s.session.phase).toBe("listening");
    s.session.pause();
    s.session.pause("away");
    s.session.comeBack(300_000);
    await pass(400);
    expect(s.session.phase).toBe("paused");
  });
});

describe("the end of a live session", () => {
  it("comes after the last word, not while the reader still recites", async () => {
    const s = studio();
    s.session.start();
    await pass(400);
    s.say(passage.slice(0, 11).join(" "));
    // Something else heard near the end used to close the session at once.
    s.say("نعم يا شيخ طيب حاضر");
    await pass(3000);
    expect(s.ended).toBe(0);
    s.say(passage.slice(11).join(" "));
    expect(s.ended).toBe(0);
    await pass(1600);
    expect(s.ended).toBe(1);
  });

  it("the words said before a recitation do not end it or count as mistakes", async () => {
    const s = studio();
    s.session.start();
    await pass(400);
    s.say("اعوذ بالله من الشيطان الرجيم بسم الله الرحمن الرحيم");
    await pass(10_000);
    expect(s.ended).toBe(0);
    expect(s.session.aligner.states.every((x) => x === "pending")).toBe(true);
  });

  it("a kept session goes on from its place", async () => {
    const a = studio();
    a.session.start();
    await pass(400);
    a.say("قل هو الله واحد الله الصمد لم");
    a.session.peek();
    const kept = JSON.parse(JSON.stringify(a.session.snapshot()));
    const b = studio();
    expect(b.session.restore(kept)).toBe(true);
    expect(b.session.phase).toBe("paused");
    expect(b.session.aligner.states).toEqual(a.session.aligner.states);
    b.session.toggle();
    await pass(400);
    b.say("يلد ولم يولد");
    const st = b.session.aligner.states;
    expect(st[3]).toBe("wrong");
    expect(b.session.aligner.heard[b.session.aligner.heardOf[3]!]!.w).toBe("واحد");
    expect(st.slice(4, 10).every((x) => x === "ok")).toBe(true);
    expect(st[10]).toBe("pending");
  });
});
