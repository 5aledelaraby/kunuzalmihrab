import { describe, expect, it } from "vitest";
import { MAX_BYTES, handleRecite } from "../src/recite";

const wav = (n: number) => new Uint8Array(n).buffer;
const post = (body: ArrayBuffer, headers: Record<string, string> = {}) =>
  new Request("https://kunuzalmihrab.com/recite", {
    method: "POST",
    headers: { "content-type": "audio/wav", origin: "https://kunuzalmihrab.com", ...headers },
    body,
  });

describe("recite (speech to text)", () => {
  it("says unavailable without the AI binding", async () => {
    expect((await handleRecite(post(wav(20_000)), {})).status).toBe(503);
  });
  it("refuses other sites, other formats and recordings too short or too long", async () => {
    const env = { AI: { run: async () => ({ text: "x" }) } };
    expect((await handleRecite(post(wav(20_000), { origin: "https://evil.example" }), env)).status).toBe(403);
    expect((await handleRecite(post(wav(20_000), { "content-type": "audio/webm" }), env)).status).toBe(415);
    expect((await handleRecite(post(wav(100)), env)).status).toBe(400);
    expect((await handleRecite(post(wav(MAX_BYTES + 10)), env)).status).toBe(413);
  });
  it("returns the text and the length of the speech", async () => {
    const seen: Record<string, unknown>[] = [];
    const env = {
      AI: {
        run: async (_m: string, input: Record<string, unknown>) => {
          seen.push(input);
          return {
            text: " قل هو الله احد ",
            segments: [
              {
                start: 0.4,
                end: 3.1,
                words: [
                  { word: " قل", start: 0.4, end: 0.71 },
                  { word: " هو", start: 0.71, end: 1.0 },
                  { word: " الله", start: 1.0, end: 2.0 },
                  { word: " احد", start: 2.0, end: 3.1 },
                ],
              },
            ],
          };
        },
      },
    };
    const res = await handleRecite(post(wav(20_000), { "cf-connecting-ip": "1.2.3.4" }), env);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { text: string; speech: number; words: [string, number, number][] };
    expect(body.text).toBe("قل هو الله احد");
    expect(body.speech).toBeCloseTo(2.7);
    expect(body.words).toEqual([
      ["قل", 0.4, 0.71],
      ["هو", 0.71, 1],
      ["الله", 1, 2],
      ["احد", 2, 3.1],
    ]);
    expect(seen[0]?.language).toBe("ar");
  });
  it("hears a search in the page's language, and anything else as Arabic", async () => {
    const heard: unknown[] = [];
    const env = {
      AI: {
        run: async (_m: string, input: Record<string, unknown>) => {
          heard.push(input.language);
          return { text: "Husary" };
        },
      },
    };
    for (const query of ["?lang=en", "?lang=xx", ""])
      await handleRecite(new Request(`https://kunuzalmihrab.com/recite${query}`, post(wav(20_000))), env);
    expect(heard).toEqual(["en", "ar", "ar"]);
  });
  it("leaves out what was heard in silence", async () => {
    const env = {
      AI: {
        run: async () => ({
          text: "الله الصمد اشتركوا في القناة",
          segments: [
            {
              start: 0,
              end: 2,
              text: "الله الصمد",
              words: [
                { word: "الله", start: 0, end: 1 },
                { word: "الصمد", start: 1, end: 2 },
              ],
            },
            {
              start: 2.5,
              end: 4,
              text: " اشتركوا في القناة",
              words: [{ word: "اشتركوا", start: 2.5, end: 3 }],
            },
            {
              start: 4,
              end: 5,
              text: " بسم",
              no_speech_prob: 0.9,
              avg_logprob: -1.2,
              words: [{ word: "بسم", start: 4, end: 5 }],
            },
          ],
        }),
      },
    };
    const res = await handleRecite(post(wav(20_000), { "cf-connecting-ip": "5.5.5.5" }), env);
    const body = (await res.json()) as { text: string; words: [string, number, number][] };
    expect(body.text).toBe("الله الصمد");
    expect(body.words.map((w) => w[0])).toEqual(["الله", "الصمد"]);
  });
  it("spaces calls from one address", async () => {
    const env = { AI: { run: async () => ({ text: "x" }) } };
    let last = 200;
    for (let i = 0; i < 125; i++)
      last = (await handleRecite(post(wav(20_000), { "cf-connecting-ip": "9.9.9.9" }), env, 1_000_000))
        .status;
    expect(last).toBe(429);
  });
  it("tells a used-up daily allowance from a busy service", async () => {
    let calls = 0;
    const failing = (message: string) => ({
      AI: {
        run: async () => {
          calls++;
          throw new Error(message);
        },
      },
    });
    const ask = async (message: string) => {
      calls = 0;
      const res = await handleRecite(post(wav(20_000), { "cf-connecting-ip": "8.8.4.4" }), failing(message));
      return { status: res.status, ...((await res.json()) as { error: string }), calls };
    };
    // Nothing is tried again today: the second audio format would be refused as well.
    expect(
      await ask("3036: you have used up your daily free allocation of 10,000 neurons, please upgrade"),
    ).toEqual({ status: 503, error: "quota", calls: 1 });
    expect(await ask("3040: Capacity temporarily exceeded, please try again.")).toEqual({
      status: 503,
      error: "busy",
      calls: 2,
    });
  });
  it("obeys the shared rate-limiting binding when there is one", async () => {
    const keys: string[] = [];
    const env = {
      AI: { run: async () => ({ text: "x" }) },
      RECITE_LIMITER: {
        limit: async ({ key }: { key: string }) => {
          keys.push(key);
          return { success: false };
        },
      },
    };
    const res = await handleRecite(post(wav(20_000), { "cf-connecting-ip": "7.7.7.7" }), env);
    expect(res.status).toBe(429);
    expect(keys).toEqual(["7.7.7.7"]);
  });
});
