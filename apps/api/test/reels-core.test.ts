import { describe, expect, it } from "vitest";
import {
  assertRights,
  ownerAssertedQuranFoundationRecord,
  buildCaption,
  buildTimeline,
  canonicalText,
  chooseTemplate,
  checkRights,
  clipBounds,
  diversityReport,
  assetAvailable,
  mustPurge,
  parseFfprobe,
  pendingQuranFoundationRecord,
  ReelsError,
  runGate,
  verifyDrawnText,
  type GateInput,
  type ProviderVerseTiming,
  type RightsRecord,
  type TemplateInfo,
} from "../src/reels";

const now = new Date("2026-12-20T00:00:00Z");
const cleared = (): RightsRecord => ({
  ...pendingQuranFoundationRecord({
    reciterId: "7",
    reciterNameAr: "مشاري راشد العفاسي",
    reciterNameEn: "Mishari Rashid al-Afasy",
    riwayah: "Hafs",
    surah: 112,
  }),
  permission: {
    basis: "terms",
    evidence: "https://example.org/terms (read 2026-12-19)",
    scope: ["facebook-reels"],
    verifiedOn: "2026-12-19",
    verifiedBy: "owner",
  },
  status: "publishable",
});

describe("rights gate", () => {
  it("an owner-asserted record passes, says what it is, and still stops for another platform", () => {
    const r = ownerAssertedQuranFoundationRecord({
      reciterId: "3",
      reciterNameAr: "ا",
      reciterNameEn: "A",
      riwayah: "Hafs",
      surah: 55,
    });
    expect(checkRights(r, "facebook-reels", now)).toEqual({ ok: true });
    expect(r.permission.basis).toBe("owner-asserted");
    expect(r.permission.evidence).toMatch(/no written reply on file/);
    expect(checkRights(r, "youtube-shorts", now).ok).toBe(false);
  });
  it("a new Quran Foundation recording is pending and cannot be published", () => {
    const r = pendingQuranFoundationRecord({
      reciterId: "7",
      reciterNameAr: "ا",
      reciterNameEn: "A",
      riwayah: "Hafs",
      surah: 1,
    });
    expect(r.status).toBe("pending");
    expect(checkRights(r, "facebook-reels", now)).toMatchObject({
      ok: false,
      code: "RIGHTS_NOT_PUBLISHABLE",
    });
  });
  it("needs a record, evidence, a verifier, the platform in scope and an unexpired permission", () => {
    expect(checkRights(undefined, "facebook-reels", now)).toMatchObject({
      ok: false,
      code: "RIGHTS_MISSING",
    });
    expect(checkRights(cleared(), "facebook-reels", now)).toEqual({ ok: true });
    expect(
      checkRights(
        { ...cleared(), permission: { ...cleared().permission, evidence: "" } },
        "facebook-reels",
        now,
      ).ok,
    ).toBe(false);
    expect(
      checkRights(
        { ...cleared(), permission: { ...cleared().permission, verifiedBy: null } },
        "facebook-reels",
        now,
      ).ok,
    ).toBe(false);
    expect(checkRights(cleared(), "youtube-shorts", now).ok).toBe(false);
    expect(
      checkRights(
        { ...cleared(), permission: { ...cleared().permission, expiresOn: "2026-12-01" } },
        "facebook-reels",
        now,
      ).ok,
    ).toBe(false);
    expect(checkRights({ ...cleared(), status: "forbidden" }, "facebook-reels", now).ok).toBe(false);
    expect(() => assertRights(undefined, "facebook-reels", now)).toThrow(ReelsError);
  });
  it("purges Quran Foundation files before a week is up, never later", () => {
    const fetched = new Date("2026-12-01T00:00:00Z");
    expect(mustPurge(fetched, "quran-foundation", new Date("2026-12-05T00:00:00Z"))).toBe(false);
    expect(mustPurge(fetched, "quran-foundation", new Date("2026-12-07T23:30:00Z"))).toBe(true);
    expect(mustPurge(fetched, "mp3quran", new Date("2027-01-01T00:00:00Z"))).toBe(false);
  });
});

// Real shape and values from the Quran Foundation chapter recitation of surah 112 (al-Afasy).
const timings: ProviderVerseTiming[] = [
  {
    verse_key: "112:1",
    timestamp_from: 0,
    timestamp_to: 2980,
    segments: [
      [1, 0, 430],
      [2, 430, 700],
      [3, 700, 1680],
      [4, 1680, 2915],
    ],
  },
  {
    verse_key: "112:2",
    timestamp_from: 2980,
    timestamp_to: 5510,
    segments: [
      [1, 2915, 3965],
      [2, 3965, 5400],
    ],
  },
];
const ayat = [
  { key: "112:1", text: " قُلْ هُوَ ٱللَّهُ أَحَدٌ" }, // the dataset really has a stray leading space here
  { key: "112:2", text: "ٱللَّهُ ٱلصَّمَدُ" },
];

describe("text and timing", () => {
  it("builds the timeline from canonical text and provider segments", () => {
    const { ayat: t, warnings } = buildTimeline(ayat, timings, 0.9);
    expect(t[0]?.words).toHaveLength(4);
    expect(t[0]?.start).toBeCloseTo(0.9);
    expect(t[1]?.words[0]?.text).toBe("ٱللَّهُ");
    expect(t[1]?.end).toBeCloseTo(0.9 + 5.4);
    expect(warnings).toEqual([]);
    expect(clipBounds(t)).toEqual({ from: t[0]?.start, to: t[1]?.end });
  });
  it("stops instead of guessing when sync cannot be established", () => {
    expect(() => buildTimeline(ayat, [timings[0] as ProviderVerseTiming], 0)).toThrowError(/no timing/);
    const short: ProviderVerseTiming = {
      ...(timings[0] as ProviderVerseTiming),
      segments: [
        [1, 0, 430],
        [2, 430, 700],
      ],
    };
    expect(() => buildTimeline([ayat[0] as (typeof ayat)[0]], [short], 0)).toThrowError(
      /4 words .* 2 timing segments/,
    );
    const bad: ProviderVerseTiming = {
      ...(timings[0] as ProviderVerseTiming),
      segments: [
        [1, 0, 430],
        [2, 430, 430],
        [3, 700, 1680],
        [4, 1680, 2915],
      ],
    };
    expect(() => buildTimeline([ayat[0] as (typeof ayat)[0]], [bad], 0)).toThrow(ReelsError);
    const reordered: ProviderVerseTiming = {
      ...(timings[0] as ProviderVerseTiming),
      segments: [
        [1, 500, 900],
        [2, 100, 400],
        [3, 700, 1680],
        [4, 1680, 2915],
      ],
    };
    expect(() => buildTimeline([ayat[0] as (typeof ayat)[0]], [reordered], 0)).toThrowError(/out of order/);
  });
  it("warns about a long silent gap inside an ayah", () => {
    const gap: ProviderVerseTiming = {
      ...(timings[1] as ProviderVerseTiming),
      segments: [
        [1, 2915, 3000],
        [2, 4000, 5400],
      ],
    };
    expect(buildTimeline([ayat[1] as (typeof ayat)[1]], [gap], 0).warnings[0]).toMatch(/gap of 1000 ms/);
  });
  it("accepts the same text apart from stray spaces and rejects any change to a letter or a mark", async () => {
    expect((await verifyDrawnText(" قُلْ هُوَ ٱللَّهُ أَحَدٌ", "قُلْ هُوَ ٱللَّهُ أَحَدٌ")).ok).toBe(true);
    expect((await verifyDrawnText("قُلْ هُوَ ٱللَّهُ أَحَدٌ", "قل هو الله أحد")).ok).toBe(false); // tashkeel removed
    expect((await verifyDrawnText("قُلْ هُوَ ٱللَّهُ أَحَدٌ", "قُلْ هُوَ ٱللَّهُ أَحَد")).ok).toBe(false); // tanween dropped
    expect(canonicalText("  أ   ب ")).toBe("أ ب");
  });
});

const templates: TemplateInfo[] = [
  { id: "dunes", tags: ["nature", "heavens"], palettes: ["dawn", "dusk"], minSec: 12 },
  { id: "minimal", tags: [], palettes: ["ivory", "ink"], maxSec: 14 },
  { id: "niche", tags: ["oneness"], palettes: ["emerald", "gold"] },
  { id: "typo", tags: [], palettes: ["dark"], maxSec: 12 },
];

describe("creative selection", () => {
  it("is deterministic and explains itself", () => {
    const a = chooseTemplate({
      templates,
      passageTags: ["nature"],
      durationSec: 20,
      history: [],
      seed: "s1",
    });
    const b = chooseTemplate({
      templates,
      passageTags: ["nature"],
      durationSec: 20,
      history: [],
      seed: "s1",
    });
    expect(a).toEqual(b);
    expect(a.template).toBe("dunes");
    expect(a.reasons.some((r) => r.includes("tags"))).toBe(true);
  });
  it("does not repeat the last template or a recent palette", () => {
    const history = [{ template: "dunes", palette: "dawn", day: "2026-12-19" }];
    const c = chooseTemplate({ templates, passageTags: ["nature"], durationSec: 20, history, seed: "s2" });
    expect(c.template).not.toBe("dunes");
    const d = chooseTemplate({
      templates: [templates[0] as TemplateInfo],
      passageTags: ["nature"],
      durationSec: 20,
      history: [{ template: "x", palette: "dawn", day: "2026-12-19" }],
      seed: "s3",
    });
    expect(d.palette).toBe("dusk");
  });
  it("short clips prefer templates made for short clips when nothing is tagged", () => {
    const c = chooseTemplate({ templates, passageTags: [], durationSec: 8, history: [], seed: "s4" });
    expect(["minimal", "typo"]).toContain(c.template);
  });
  it("reports shares and blocks reuse of a background within 14 days", () => {
    const h = [
      { template: "dunes", palette: "dawn", asset: "plate-1", day: "2026-12-18" },
      { template: "niche", palette: "gold", day: "2026-12-17" },
    ];
    expect(diversityReport(h).templates).toEqual({ dunes: 0.5, niche: 0.5 });
    expect(assetAvailable("plate-1", h, "2026-12-20")).toBe(false);
    expect(assetAvailable("plate-1", h, "2027-01-05")).toBe(true);
    expect(assetAvailable("plate-2", h, "2026-12-20")).toBe(true);
  });
});

const good: GateInput = {
  probe: {
    width: 1080,
    height: 1920,
    fps: 30,
    durationSec: 15.67,
    videoCodec: "h264",
    pixFmt: "yuv420p",
    audioCodec: "aac",
    sampleRate: 48000,
    channels: 2,
    audioBitrate: 156_000,
  },
  loudnessLufs: -17.1,
  truePeakDb: -4.6,
  textMatches: true,
  timingValid: true,
  startsAtAyahStart: true,
  endsAtAyahEnd: true,
  rightsOk: true,
  assetsCleared: true,
  reciterShown: true,
  captionHasCredit: true,
  layoutOk: true,
  minContrast: 9,
};

describe("quality gate", () => {
  it("passes the measured Phase B demo videos", () => {
    const r = runGate(good);
    expect(r.passed).toBe(true);
    expect(r.checks.every((c) => c.ok)).toBe(true);
  });
  it.each([
    ["resolution", { probe: { ...good.probe, width: 1080, height: 1350 } }],
    ["frame-rate", { probe: { ...good.probe, fps: 20 } }],
    ["duration", { probe: { ...good.probe, durationSec: 95 } }],
    ["audio-format", { probe: { ...good.probe, sampleRate: 44100 } }],
    ["audio-format", { probe: { ...good.probe, audioBitrate: 64_000 } }],
    ["loudness", { loudnessLufs: -23 }],
    ["true-peak", { truePeakDb: -0.2 }],
    ["legibility", { minContrast: 4 }],
    ["text-integrity", { textMatches: false }],
    ["verse-boundaries", { endsAtAyahEnd: false }],
    ["rights", { rightsOk: false }],
    ["assets", { assetsCleared: false }],
    ["caption-credit", { captionHasCredit: false }],
  ])("stops on a failing %s", (name, patch) => {
    const r = runGate({ ...good, ...patch } as GateInput);
    expect(r.passed).toBe(false);
    expect(r.checks.find((c) => c.name === name)?.ok).toBe(false);
  });
  it("reads ffprobe json", () => {
    const p = parseFfprobe({
      streams: [
        {
          codec_type: "video",
          codec_name: "h264",
          width: 1080,
          height: 1920,
          r_frame_rate: "30/1",
          pix_fmt: "yuv420p",
        },
        { codec_type: "audio", codec_name: "aac", sample_rate: "48000", channels: 2, bit_rate: "156243" },
      ],
      format: { duration: "15.67" },
    });
    expect(p).toMatchObject({
      width: 1080,
      fps: 30,
      audioCodec: "aac",
      sampleRate: 48000,
      audioBitrate: 156243,
      durationSec: 15.67,
    });
  });
});

describe("caption", () => {
  it("carries the verses verbatim, the reciter and the source credit", () => {
    const c = buildCaption({
      ayat,
      surahNameAr: "سورة الإخلاص",
      rights: cleared(),
      link: "https://kunuzalmihrab.com/ar/quran/112",
    });
    expect(c).toContain("قُلْ هُوَ ٱللَّهُ أَحَدٌ ٱللَّهُ ٱلصَّمَدُ");
    expect(c).toContain("112:1 – 112:2");
    expect(c).toContain("مؤسسة القرآن");
    expect(c).toContain("القارئ: مشاري راشد العفاسي");
  });
});
