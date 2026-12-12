/** Follow-along timing and offline audio routes (src/audio-proxy.ts), with MP3Quran mocked. */
import { describe, expect, it, vi } from "vitest";
import { TIMING_READS_URL, handleAudioRoute, isAudioRoute } from "../src/audio-proxy";

const catalog = {
  recitations: [
    { id: 123, server: "https://cdn.mp3quran.net/audio/mishary-alafasy/r1/", surahs: [1, 2] },
    { id: 7, server: "https://evil.example.com/audio/", surahs: [1] },
  ],
};
const env = {
  ASSETS: {
    fetch: async (r: Request) =>
      new URL(r.url).pathname === "/data/catalog.json"
        ? Response.json(catalog)
        : new Response("", { status: 404 }),
  },
};
const reads = [{ id: 123, folder_url: "https://cdn.mp3quran.net/audio/mishary-alafasy/r1/" }];
const timing = [
  { ayah: 2, start_time: 6000, end_time: 11000 },
  { ayah: 1, start_time: 0, end_time: 6000 },
  { ayah: 0, start_time: 0, end_time: 1 },
];
const upstream = vi.fn(async (input: Request | string) => {
  const url = typeof input === "string" ? input : input.url;
  if (url === TIMING_READS_URL) return Response.json(reads);
  if (url.startsWith("https://mp3quran.net/api/v3/ayat_timing?")) return Response.json(timing);
  if (url.endsWith(".mp3"))
    return new Response("ID3audio", {
      headers: { "content-type": "application/octet-stream", "content-length": "8" },
    });
  return new Response("", { status: 404 });
});
const get = (path: string) =>
  handleAudioRoute(new Request(`https://kunuzalmihrab.com${path}`), env, upstream);

describe("audio routes", () => {
  it("recognises only its own paths", () => {
    expect(isAudioRoute("/audio-timing/123/1.json")).toBe(true);
    expect(isAudioRoute("/offline-audio/123/2.mp3")).toBe(true);
    expect(isAudioRoute("/audio-timing/reads.json")).toBe(true);
    expect(isAudioRoute("/offline-audio/../etc.mp3")).toBe(false);
    expect(isAudioRoute("/audio-timing/123/1.json/x")).toBe(false);
  });

  it("returns sorted ayah timings for a catalogue recitation", async () => {
    const res = await get("/audio-timing/123/1.json");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      recitation: 123,
      surah: 1,
      ayahs: [
        { ayah: 1, start: 0, end: 6000 },
        { ayah: 2, start: 6000, end: 11000 },
      ],
    });
    expect(upstream).toHaveBeenCalledWith(
      "https://mp3quran.net/api/v3/ayat_timing?surah=1&read=123",
      expect.anything(),
    );
  });

  it("serves the surah file from this origin as audio", async () => {
    const res = await get("/offline-audio/123/2.mp3");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("audio/mpeg");
    expect(res.headers.get("content-length")).toBe("8");
    expect(await res.text()).toBe("ID3audio");
    expect(upstream).toHaveBeenCalledWith(
      "https://cdn.mp3quran.net/audio/mishary-alafasy/r1/002.mp3",
      expect.anything(),
    );
  });

  it("refuses unknown recitations, missing surahs and servers outside MP3Quran", async () => {
    expect((await get("/offline-audio/999/1.mp3")).status).toBe(404);
    expect((await get("/offline-audio/123/3.mp3")).status).toBe(404);
    expect((await get("/offline-audio/123/0.mp3")).status).toBe(404);
    expect((await get("/offline-audio/7/1.mp3")).status).toBe(404);
    expect(upstream).not.toHaveBeenCalledWith(expect.stringContaining("evil.example.com"), expect.anything());
  });

  it("lists the catalogue recitations that have timing", async () => {
    const res = await get("/audio-timing/reads.json");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ recitations: [123] });
  });

  it("answers 404 when the recitation has no timing", async () => {
    expect((await get("/audio-timing/123/2.json")).status).toBe(200);
    reads.length = 0;
    expect((await get("/audio-timing/123/2.json")).status).toBe(404);
  });
});

describe("recitations hosted by the site", () => {
  const hostedCatalog = {
    recitations: [
      ...catalog.recitations,
      { id: 700001, server: "https://kunuzalmihrab.com/audio/ali-naqrashi/", surahs: [2, 3] },
    ],
  };
  const files: Record<string, Response | (() => Response)> = {
    "/data/catalog.json": () => Response.json(hostedCatalog),
    "/audio/ali-naqrashi/002.json": () =>
      Response.json([
        { ayah: 2, start: 9000, end: 15000 },
        { ayah: 1, start: 4000, end: 9000 },
      ]),
    "/audio/ali-naqrashi/002.mp3": () => new Response("ID3x", { headers: { "content-length": "4" } }),
  };
  const hostedEnv = {
    ASSETS: {
      fetch: async (r: Request) => {
        const f = files[new URL(r.url).pathname];
        return f ? (typeof f === "function" ? f() : f) : new Response("", { status: 404 });
      },
    },
  };
  const hget = (path: string) =>
    handleAudioRoute(new Request(`https://kunuzalmihrab.com${path}`), hostedEnv, upstream);

  it("serves the timing file next to the surah, sorted", async () => {
    const res = await hget("/audio-timing/700001/2.json");
    expect(res.status).toBe(200);
    expect(((await res.json()) as { ayahs: { ayah: number }[] }).ayahs.map((a) => a.ayah)).toEqual([1, 2]);
  });

  it("answers 404 for a hosted surah without timing", async () => {
    expect((await hget("/audio-timing/700001/3.json")).status).toBe(404);
  });

  it("lists the hosted recitation among those with timing", async () => {
    const res = await hget("/audio-timing/reads.json");
    expect(((await res.json()) as { recitations: number[] }).recitations).toContain(700001);
  });

  it("serves the hosted surah file for offline listening", async () => {
    const res = await hget("/offline-audio/700001/2.mp3");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("audio/mpeg");
    expect(await res.text()).toBe("ID3x");
  });
});
