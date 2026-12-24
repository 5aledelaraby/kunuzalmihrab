import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LiveSession, type LiveEvents } from "../../src/scripts/hifz/session";
import { installMic, type FakeMic } from "./fake-mic";

const passage = Array.from(
  { length: 400 },
  (_, i) =>
    `كلمه${"ابتثجحخدرز"[i % 10]}${"سشصضطظعغفق"[Math.floor(i / 10) % 10]}${"كلمنهرمبدث"[Math.floor(i / 100)]}`,
);
const ev: LiveEvents = { update() {}, change() {} };
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const right = (s: LiveSession) => s.aligner.states.filter((x) => x === "ok").length;
const only = { ai: true, browser: false };

let mic: FakeMic;
/** The words the service gives for each part, in the order the parts were sent. */
let said = 0;
let service: (n: number) => Promise<Response> | Response;
let asked = 0;
const answer = (n: number) =>
  new Response(
    JSON.stringify({
      text: "x",
      speech: 1,
      words: passage.slice(n * 4, n * 4 + 4).map((w, i) => [w, i * 0.4, i * 0.4 + 0.3]),
    }),
  );

beforeEach(() => {
  vi.useFakeTimers();
  mic = installMic();
  said = 0;
  asked = 0;
  service = (n) => answer(n);
  vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
    const n = said++;
    asked++;
    return Promise.race([
      service(n),
      new Promise<Response>((_, no) =>
        init.signal?.addEventListener("abort", () => no(new Error("aborted"))),
      ),
    ]);
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** One phrase: three seconds of voice, then a second of quiet. */
async function recite(times = 1) {
  for (let i = 0; i < times; i++) {
    mic.mode = "voice";
    await pass(3000);
    mic.mode = "quiet";
    await pass(1000);
  }
}
async function begin() {
  const s = new LiveSession(passage, ev, "ai", only);
  s.start();
  await pass(200);
  expect(s.phase).toBe("listening");
  return s;
}

describe("listening with the AI", () => {
  it("follows a long recitation to the end", async () => {
    const s = await begin();
    await recite(60);
    expect(right(s)).toBe(240);
    expect(s.phase).toBe("listening");
    expect(Math.round(s.seconds)).toBe(240);
    s.cancel();
    expect(mic.live).toBe(0);
  });

  it("does not take a steady recitation without pauses for background", async () => {
    const s = await begin();
    mic.mode = "voice";
    await pass(40_000);
    expect(asked).toBeGreaterThanOrEqual(4);
    s.cancel();
  });

  it("sends nothing while the reader is silent", async () => {
    const s = await begin();
    await pass(120_000);
    expect(asked).toBe(0);
    expect(s.phase).toBe("listening");
    s.cancel();
  });

  it("a call takes the microphone and gives it back", async () => {
    const s = await begin();
    await recite(2);
    mic.mute();
    await pass(1000);
    expect(s.trouble).toBe("interrupted");
    await pass(2000);
    mic.unmute();
    await recite(2);
    expect(s.trouble).toBeNull();
    expect(right(s)).toBe(16);
    expect(mic.opened).toBe(1);
    s.cancel();
  });

  it.each([
    ["taken and never given back", () => mic.mute()],
    ["ended by the phone", () => mic.end()],
    ["that stops giving sound", () => void (mic.mode = "stalled")],
    ["that gives only silence", () => void (mic.mode = "zeros")],
  ])("opens again a microphone %s", async (_, fault) => {
    const s = await begin();
    await recite(2);
    fault();
    await pass(3600);
    if (mic.mode !== "quiet") mic.mode = "quiet";
    await pass(6000);
    expect(mic.opened).toBe(2);
    expect(mic.maxLive).toBe(1);
    await recite(2);
    expect(s.phase).toBe("listening");
    expect(s.trouble).toBeNull();
    expect(right(s)).toBe(16);
    s.cancel();
    expect(mic.live).toBe(0);
  });

  it("says so when the microphone never gives any sound", async () => {
    mic.mode = "zeros";
    const s = new LiveSession(passage, ev, "ai", only);
    s.start();
    await pass(30_000);
    expect(s.phase).toBe("paused");
    expect(s.error).toBe("deaf");
    expect(mic.live).toBe(0);
  });

  it("closes a microphone allowed only after the reader left", async () => {
    mic.askMs = 5000;
    const s = new LiveSession(passage, ev, "ai", only);
    s.start();
    await pass(1000);
    s.cancel();
    await pass(10_000);
    expect(mic.opened).toBe(1);
    expect(mic.live).toBe(0);
  });

  it("a refused microphone is reported", async () => {
    mic.answer = "deny";
    const s = new LiveSession(passage, ev, "ai", only);
    s.start();
    await pass(1000);
    expect(s.error).toBe("denied");
    expect(s.phase).toBe("paused");
  });
});

describe("the connection to the service", () => {
  it("one part that never answers does not hold back the words after it", async () => {
    service = (n) => (n === 1 ? new Promise<Response>(() => undefined) : answer(n));
    const s = await begin();
    await recite(6);
    // Parts 0, 2, 3… are shown; part 1's words are marked for now.
    expect(right(s)).toBeGreaterThanOrEqual(12);
    s.cancel();
  });

  it("a late part is put in its place", async () => {
    service = (n) =>
      n === 1 ? new Promise<Response>((r) => setTimeout(() => r(answer(1)), 12_000)) : answer(n);
    const s = await begin();
    await recite(8);
    expect(right(s)).toBe(32);
    expect(s.aligner.states.slice(0, 32).every((x) => x === "ok")).toBe(true);
    s.cancel();
  });

  it("keeps the parts while the connection is away", async () => {
    const s = await begin();
    await recite(2);
    Object.assign(navigator as object, { onLine: false });
    const before = said;
    service = () => Promise.reject(new TypeError("failed to fetch"));
    await recite(4);
    expect(s.trouble).toBe("offline");
    expect(s.phase).toBe("listening");
    Object.assign(navigator as object, { onLine: true });
    let next = before;
    const order = new Map<number, number>();
    service = (n) => {
      if (!order.has(n)) order.set(n, next++);
      return answer(order.get(n)!);
    };
    await pass(5000);
    expect(right(s)).toBe(24);
    expect(s.trouble).toBeNull();
    s.cancel();
  });

  it("words that could not be checked are not counted as skipped", async () => {
    // The second phrase is refused every time it is sent; the ones after it are heard.
    let refused: unknown = null;
    const parts = new Map<unknown, number>();
    vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
      if (!parts.has(init.body)) parts.set(init.body, parts.size);
      const n = parts.get(init.body)!;
      if (n === 1) refused = init.body;
      return init.body === refused ? new Response("{}", { status: 500 }) : answer(n);
    });
    const s = await begin();
    await recite(8);
    expect(s.phase).toBe("listening");
    expect(right(s)).toBe(28);
    expect(s.aligner.states.slice(4, 8)).toEqual(["missing", "missing", "missing", "missing"]);
    expect([4, 5, 6, 7].every((j) => s.aligner.unsure(j))).toBe(true);
    s.cancel();
  });

  it("stops and says so when the free daily allowance is used up", async () => {
    service = () => new Response(JSON.stringify({ error: "quota" }), { status: 503 });
    const s = await begin();
    await recite(1);
    await pass(500);
    expect(s.phase).toBe("paused");
    expect(s.error).toBe("quota");
    expect(mic.live).toBe(0);
  });

  it("the end never waits for ever", async () => {
    const s = await begin();
    await recite(2);
    service = () => new Promise<Response>(() => undefined);
    await recite(2);
    let done = false;
    void s.finish().then(() => (done = true));
    await pass(1000);
    expect(s.phase).toBe("finishing");
    await pass(30_000);
    expect(done).toBe(true);
    expect(s.phase).toBe("done");
    expect(mic.live).toBe(0);
  });

  it("the last check is left out when everything was right", async () => {
    const s = await begin();
    await recite(3);
    const before = asked;
    const p = s.finish();
    await pass(1000);
    const r = await p;
    expect(asked).toBe(before);
    expect(r.audio?.type).toBe("audio/wav");
  });
});
