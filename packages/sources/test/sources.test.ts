import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  Mp3QuranProvider,
  ProviderError,
  QuranComProvider,
  getJson,
  parseSurahList,
  stripTranslationMarkup,
  type FetchLike,
} from "../src";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const noWait = { backoffMs: () => 0 };

describe("getJson", () => {
  it("validates responses against the schema", async () => {
    const fetch: FetchLike = async () => json({ a: 1 });
    await expect(
      getJson("https://x.test", z.object({ a: z.number() }), { provider: "p", fetch }),
    ).resolves.toEqual({ a: 1 });
  });

  it("raises a schema error instead of returning bad data", async () => {
    const fetch: FetchLike = async () => json({ a: "nope" });
    const p = getJson("https://x.test", z.object({ a: z.number() }), { provider: "p", fetch });
    await expect(p).rejects.toBeInstanceOf(ProviderError);
    await expect(p).rejects.toMatchObject({ code: "schema" });
  });

  it("retries 5xx and network errors, then succeeds", async () => {
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls++;
      if (calls === 1) throw new TypeError("socket hang up");
      if (calls === 2) return json({}, 503);
      return json({ ok: true });
    };
    await expect(
      getJson("https://x.test", z.object({ ok: z.boolean() }), { provider: "p", fetch, ...noWait }),
    ).resolves.toEqual({ ok: true });
    expect(calls).toBe(3);
  });

  it("does not retry 404 and reports it", async () => {
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls++;
      return json({}, 404);
    };
    await expect(
      getJson("https://x.test", z.object({}), { provider: "p", fetch, ...noWait }),
    ).rejects.toMatchObject({ code: "http", status: 404 });
    expect(calls).toBe(1);
  });

  it("gives up after the retry budget", async () => {
    const fetch: FetchLike = async () => json({}, 500);
    await expect(
      getJson("https://x.test", z.object({}), { provider: "p", fetch, retries: 2, ...noWait }),
    ).rejects.toMatchObject({ code: "http", status: 500 });
  });
});

describe("QuranComProvider", () => {
  it("follows pagination until next_page is null", async () => {
    const verse = (n: number) => ({
      verse_number: n,
      verse_key: `1:${n}`,
      hizb_number: 1,
      rub_el_hizb_number: 1,
      ruku_number: 1,
      manzil_number: 1,
      sajdah_number: null,
      page_number: 1,
      juz_number: 1,
      text_uthmani: "ب",
      text_imlaei_simple: "ب",
    });
    const pages: Record<string, unknown> = {
      "1": { verses: [verse(1), verse(2)], pagination: { current_page: 1, next_page: 2, total_records: 3 } },
      "2": { verses: [verse(3)], pagination: { current_page: 2, next_page: null, total_records: 3 } },
    };
    const fetch: FetchLike = async (url) => json(pages[new URL(url).searchParams.get("page") ?? ""]);
    const verses = await new QuranComProvider({ fetch }).versesByChapter(1);
    expect(verses.map((v) => v.verse_key)).toEqual(["1:1", "1:2", "1:3"]);
  });

  it("strips footnote markup from translations", () => {
    expect(
      stripTranslationMarkup(
        "In the name of Allāh,<sup foot_note=195932>1</sup> the Entirely Merciful.<sup foot_note=2>2</sup>",
      ),
    ).toBe("In the name of Allāh, the Entirely Merciful.");
  });

  it("leaves no tag behind from nested or broken markup", () => {
    for (const input of ["<<b>script>alert(1)", "<scr<i>ipt>x", "a <sup>1</sup>> b"])
      expect(stripTranslationMarkup(input)).not.toMatch(/[<>]/);
    expect(stripTranslationMarkup("<<b>script>alert(1)")).toBe("scriptalert(1)");
    expect(stripTranslationMarkup("a < b")).toBe("a b");
  });

  it("tidies spaces exactly like the regexes it replaced", () => {
    const alphabet = ["a", "b", " ", " ", "\n", "\t", "\u00a0", ",", ".", "!", "?"];
    let seed = 7;
    const next = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31);
    for (let n = 0; n < 2000; n++) {
      const text = Array.from({ length: next() % 16 }, () => alphabet[next() % alphabet.length]).join("");
      const expected = text
        .replace(/\s+([,.;:!?])/g, "$1")
        .replace(/\s{2,}/g, " ")
        .trim();
      expect(stripTranslationMarkup(text), JSON.stringify(text)).toBe(expected);
    }
  });

  it("stays fast on long runs of brackets or spaces", () => {
    const start = performance.now();
    stripTranslationMarkup("<".repeat(100_000));
    stripTranslationMarkup("<sup>".repeat(50_000));
    stripTranslationMarkup(`a${" ".repeat(100_000)}b`);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

describe("Mp3QuranProvider", () => {
  it("parses reciters", async () => {
    const fetch: FetchLike = async () =>
      json({
        reciters: [
          {
            id: 1,
            name: "R",
            letter: "R",
            date: "2025-01-01",
            moshaf: [
              {
                id: 1,
                name: "Hafs",
                server: "https://x.test/r/",
                rewaya_id: 1,
                surah_total: 2,
                moshaf_type: 11,
                surah_list: "1,2",
              },
            ],
          },
        ],
      });
    const r = await new Mp3QuranProvider({ fetch }).reciters("ar");
    expect(r[0]?.moshaf[0]?.server).toBe("https://x.test/r/");
  });

  it("parses and validates surah lists", () => {
    expect(parseSurahList("3,1,2,2")).toEqual([1, 2, 3]);
    expect(parseSurahList("")).toEqual([]);
    expect(() => parseSurahList("1,115")).toThrow();
    expect(() => parseSurahList("1,x")).toThrow();
  });
});
