import { describe, expect, it } from "vitest";
import {
  MAX_ATTEMPTS_PER_SOURCE,
  currentTrack,
  currentUrl,
  initialPlayerState,
  mp3quranSurahUrl,
  playerReducer as r,
  recitationQueue,
  retryDelayMs,
  shuffledOrder,
  type PlayerState,
  type Track,
} from "../src";

const track = (n: number, urls = [`https://a.test/${n}.mp3`]): Track => ({
  id: `t${n}`,
  title: `S${n}`,
  subtitle: "R",
  surah: n,
  reciterId: 1,
  recitationId: 1,
  urls,
});
const three = [track(1), track(2), track(3)];
const loaded = (extra: Partial<PlayerState> = {}) =>
  r({ ...initialPlayerState, ...extra }, { type: "load", tracks: three, startIndex: 0 });

describe("queue navigation", () => {
  it("loads and starts at the requested track", () => {
    const s = r(initialPlayerState, { type: "load", tracks: three, startIndex: 1 });
    expect(currentTrack(s)?.surah).toBe(2);
    expect(s.status).toBe("loading");
  });

  it("can load paused for resume", () => {
    const s = r(initialPlayerState, {
      type: "load",
      tracks: three,
      startIndex: 2,
      resumeAt: 42,
      autoplay: false,
    });
    expect(s.status).toBe("paused");
    expect(s.resumeAt).toBe(42);
  });

  it("advances on end and stops after the last track when repeat is off", () => {
    let s = loaded();
    s = r(s, { type: "ended" });
    s = r(s, { type: "ended" });
    expect(currentTrack(s)?.surah).toBe(3);
    s = r(s, { type: "ended" });
    expect(s.status).toBe("paused");
    expect(currentTrack(s)?.surah).toBe(3);
  });

  it("repeat all wraps to the start; repeat one replays", () => {
    let s = r(loaded(), { type: "setRepeat", mode: "all" });
    s = r(r(r(s, { type: "ended" }), { type: "ended" }), { type: "ended" });
    expect(currentTrack(s)?.surah).toBe(1);
    s = r(s, { type: "setRepeat", mode: "one" });
    s = r(s, { type: "ended" });
    expect(currentTrack(s)?.surah).toBe(1);
    expect(s.status).toBe("loading");
  });

  it("prev at the first track restarts it", () => {
    const s = r(loaded(), { type: "prev" });
    expect(currentTrack(s)?.surah).toBe(1);
  });

  it("jumps to a queue index", () => {
    expect(currentTrack(r(loaded(), { type: "jump", queueIndex: 2 }))?.surah).toBe(3);
  });

  it("ignores controls with an empty queue", () => {
    expect(r(initialPlayerState, { type: "next" })).toBe(initialPlayerState);
    expect(r(initialPlayerState, { type: "play" })).toBe(initialPlayerState);
  });
});

describe("shuffle", () => {
  it("is a permutation that keeps the current track first", () => {
    const o = shuffledOrder(10, 4, 7);
    expect(o[0]).toBe(4);
    expect([...o].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(shuffledOrder(10, 4, 7)).toEqual(o);
  });

  it("toggling shuffle keeps the current track and restores order when off", () => {
    let s = r(loaded(), { type: "jump", queueIndex: 1 });
    s = r(s, { type: "toggleShuffle", seed: 3 });
    expect(currentTrack(s)?.surah).toBe(2);
    s = r(s, { type: "toggleShuffle" });
    expect(s.order).toEqual([0, 1, 2]);
    expect(currentTrack(s)?.surah).toBe(2);
  });
});

describe("speed and sleep timer", () => {
  it("accepts only supported speeds", () => {
    expect(r(loaded(), { type: "setSpeed", speed: 1.5 }).speed).toBe(1.5);
    expect(r(loaded(), { type: "setSpeed", speed: 9 }).speed).toBe(1);
  });

  it("pauses when the sleep deadline passes", () => {
    let s = r(r(loaded(), { type: "playing" }), { type: "setSleep", minutes: 15, now: 1000 });
    expect(s.sleepAt).toBe(1000 + 15 * 60_000);
    s = r(s, { type: "tick", now: 1000 + 14 * 60_000 });
    expect(s.status).toBe("playing");
    s = r(s, { type: "tick", now: 1000 + 15 * 60_000 });
    expect(s.status).toBe("paused");
    expect(s.sleepAt).toBeNull();
  });

  it("can cancel the timer", () => {
    expect(r(loaded(), { type: "setSleep", minutes: null, now: 0 }).sleepAt).toBeNull();
  });
});

describe("error recovery", () => {
  it("retries a network error, then falls back to the next source, then fails", () => {
    let s = r(
      { ...initialPlayerState },
      { type: "load", tracks: [track(1, ["https://a/1.mp3", "https://b/1.mp3"])] },
    );
    for (let i = 1; i < MAX_ATTEMPTS_PER_SOURCE; i++) {
      s = r(s, { type: "mediaError", reason: "network", online: true });
      expect(s.status).toBe("retrying");
      s = r(s, { type: "retryNow" });
    }
    s = r(s, { type: "mediaError", reason: "network", online: true });
    expect(currentUrl(s)).toBe("https://b/1.mp3");
    expect(s.status).toBe("loading");
    s = r(s, { type: "mediaError", reason: "not_found", online: true });
    expect(s.status).toBe("error");
  });

  it("a missing file skips retries", () => {
    const s = r(loaded(), { type: "mediaError", reason: "not_found", online: true });
    expect(s.status).toBe("error");
  });

  it("waits while offline and resumes when back online", () => {
    let s = r(loaded(), { type: "mediaError", reason: "network", online: false });
    expect(s.status).toBe("retrying");
    expect(s.error).toBe("offline");
    s = r(s, { type: "online" });
    expect(s.status).toBe("loading");
  });

  it("play after a terminal error tries again", () => {
    let s = r(loaded(), { type: "mediaError", reason: "not_found", online: true });
    s = r(s, { type: "play" });
    expect(s.status).toBe("loading");
    expect(s.attempts).toBe(0);
  });

  it("backs off exponentially with a cap", () => {
    expect([1, 2, 3, 4, 10].map(retryDelayMs)).toEqual([1000, 2000, 4000, 8000, 15000]);
  });
});

describe("mp3quran urls", () => {
  it("pads surah numbers and normalizes the trailing slash", () => {
    expect(mp3quranSurahUrl("https://server8.mp3quran.net/afs", 2)).toBe(
      "https://server8.mp3quran.net/afs/002.mp3",
    );
    expect(mp3quranSurahUrl("https://server8.mp3quran.net/afs/", 114)).toBe(
      "https://server8.mp3quran.net/afs/114.mp3",
    );
  });

  it("rejects bad input", () => {
    expect(() => mp3quranSurahUrl("https://x.test/", 0)).toThrow(RangeError);
    expect(() => mp3quranSurahUrl("http://x.test/", 1)).toThrow(/https/);
  });

  it("builds a queue only from surahs the recitation contains", () => {
    const q = recitationQueue(
      { reciterId: 5, recitationId: 9, reciterName: "R", server: "https://x.test/r/", surahs: [1, 2, 114] },
      (n) => `S${n}`,
      [2, 3, 114],
    );
    expect(q.map((t) => t.surah)).toEqual([2, 114]);
    expect(q[0]?.urls[0]).toBe("https://x.test/r/002.mp3");
  });
});
