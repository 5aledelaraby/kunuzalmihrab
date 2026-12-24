import { describe, expect, it } from "vitest";
import { Segmenter } from "../../src/scripts/hifz/segmenter";

/** A block of 100 ms whose loudness is `level`. */
const block = (level: number) => {
  const b = new Float32Array(1600);
  for (let i = 0; i < b.length; i++) b[i] = level * Math.SQRT2 * Math.sin(i / 5);
  return b;
};
/** Pushes these levels (one a block) and returns the parts sent: [start, end] in seconds. */
function listen(levels: number[]) {
  const parts: [number, number][] = [];
  const s = new Segmenter((start, blocks) => parts.push([start, start + blocks.length * 0.1]));
  levels.forEach((l, i) => s.push(block(l), i * 0.1));
  s.flush();
  return parts;
}
const seconds = (n: number, level: (i: number) => number) =>
  Array.from({ length: Math.round(n * 10) }, (_, i) => level(i));
const voice = (base: number) => (i: number) =>
  base * (0.75 + 0.35 * Math.sin(i * 1.7) + 0.2 * Math.sin(i * 0.61));
const room = (i: number) => 0.003 + 0.001 * Math.sin(i);
const total = (parts: [number, number][]) => parts.reduce((a, [x, y]) => a + y - x, 0);

describe("cutting the recitation into parts", () => {
  it("cuts at the pauses and loses nothing of the voice", () => {
    const levels = [
      ...seconds(1, room),
      ...seconds(5, voice(0.12)),
      ...seconds(0.7, room),
      ...seconds(4, voice(0.12)),
      ...seconds(0.7, room),
      ...seconds(3, voice(0.12)),
      ...seconds(1, room),
    ];
    const parts = listen(levels);
    expect(parts.length).toBeGreaterThanOrEqual(3);
    // Each stretch of voice is inside the parts sent.
    for (const [from, to] of [
      [1, 6],
      [6.7, 10.7],
      [11.4, 14.4],
    ] as const) {
      const covered = parts.reduce((a, [x, y]) => a + Math.max(0, Math.min(y, to) - Math.max(x, from)), 0);
      expect(covered).toBeGreaterThan(to - from - 0.15);
    }
  });

  it("a long recitation without a pause is all sent, in parts of eight seconds at most", () => {
    for (const base of [0.25, 0.08, 0.04]) {
      const parts = listen(seconds(60, voice(base)));
      expect(total(parts), `level ${base}`).toBeGreaterThan(58);
      for (const [x, y] of parts) expect(y - x).toBeLessThan(8.15);
    }
  });

  it("a voice that grows softer after a loud beginning is still sent", () => {
    const parts = listen([
      ...seconds(1, room),
      ...seconds(8, voice(0.3)),
      ...seconds(0.6, room),
      ...seconds(20, voice(0.05)),
    ]);
    expect(total(parts)).toBeGreaterThan(26);
  });

  it("silence and a steady hum are not sent", () => {
    expect(listen(seconds(30, () => 0))).toEqual([]);
    expect(listen(seconds(30, room))).toEqual([]);
    expect(listen(seconds(30, (i) => 0.02 + 0.0005 * Math.sin(i)))).toEqual([]);
  });
});
