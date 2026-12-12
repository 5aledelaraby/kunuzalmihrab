import { describe, expect, it } from "vitest";
import { handleHostedAudio, isHostedAudio, parseRange } from "../src/hosted-audio";

const bytes = new Uint8Array(1000).map((_, i) => i % 256);
const env = { ASSETS: { fetch: async () => new Response(bytes) } };

describe("hosted recitations", () => {
  it("only matches surah files under /audio/", () => {
    expect(isHostedAudio("/audio/ali-naqrashi/002.mp3")).toBe(true);
    expect(isHostedAudio("/audio/../secret")).toBe(false);
    expect(isHostedAudio("/audio/x/2.mp3")).toBe(false);
  });
  it("reads ranges", () => {
    expect(parseRange("bytes=0-99", 1000)).toEqual({ start: 0, end: 99 });
    expect(parseRange("bytes=900-", 1000)).toEqual({ start: 900, end: 999 });
    expect(parseRange("bytes=-10", 1000)).toEqual({ start: 990, end: 999 });
    expect(parseRange("bytes=2000-", 1000)).toBe("bad");
    expect(parseRange(null, 1000)).toBeNull();
  });
  it("answers a range with 206 and the part", async () => {
    const res = await handleHostedAudio(
      new Request("https://kunuzalmihrab.com/audio/a/002.mp3", { headers: { range: "bytes=10-19" } }),
      env,
    );
    expect(res.status).toBe(206);
    expect(res.headers.get("content-range")).toBe("bytes 10-19/1000");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(bytes.slice(10, 20));
  });
  it("answers without a range with the whole file", async () => {
    const res = await handleHostedAudio(new Request("https://kunuzalmihrab.com/audio/a/002.mp3"), env);
    expect(res.status).toBe(200);
    expect(res.headers.get("accept-ranges")).toBe("bytes");
    expect((await res.arrayBuffer()).byteLength).toBe(1000);
  });
});
