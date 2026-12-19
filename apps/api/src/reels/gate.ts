/**
 * Quality gate: every rendered video must pass all checks before it can be held for publishing.
 * Inputs are measurements (ffprobe, loudness analysis, the template's own report); the gate only judges them.
 */
export interface Probe {
  width: number;
  height: number;
  fps: number;
  durationSec: number;
  videoCodec: string;
  pixFmt: string;
  audioCodec: string;
  sampleRate: number;
  channels: number;
  audioBitrate: number;
}

export interface GateInput {
  probe: Probe;
  loudnessLufs: number;
  truePeakDb: number;
  textMatches: boolean;
  timingValid: boolean;
  startsAtAyahStart: boolean;
  endsAtAyahEnd: boolean;
  rightsOk: boolean;
  assetsCleared: boolean;
  reciterShown: boolean;
  captionHasCredit: boolean;
  /** Template-reported: no text outside the safe area and no overlapping boxes. */
  layoutOk: boolean;
  /** Lowest contrast ratio measured behind the verse on sampled frames. */
  minContrast: number;
}

export interface GateCheck {
  name: string;
  ok: boolean;
  detail: string;
}
export interface GateReport {
  passed: boolean;
  checks: GateCheck[];
}

export function runGate(i: GateInput): GateReport {
  const p = i.probe;
  const c: GateCheck[] = [];
  const add = (name: string, ok: boolean, detail: string) => c.push({ name, ok, detail });
  add(
    "text-integrity",
    i.textMatches,
    i.textMatches ? "drawn text equals canonical text" : "drawn text differs from canonical text",
  );
  add("timing", i.timingValid, i.timingValid ? "word timing validated" : "word timing invalid");
  add(
    "verse-boundaries",
    i.startsAtAyahStart && i.endsAtAyahEnd,
    `starts at ayah start: ${i.startsAtAyahStart}, ends at ayah end: ${i.endsAtAyahEnd}`,
  );
  add("resolution", p.width * 16 === p.height * 9 && p.width >= 540, `${p.width}x${p.height}`);
  add("frame-rate", p.fps >= 24 && p.fps <= 60 && Number.isInteger(p.fps), `${p.fps} fps`);
  add("duration", p.durationSec >= 3 && p.durationSec <= 90, `${p.durationSec.toFixed(2)} s`);
  add("video-codec", p.videoCodec === "h264" && p.pixFmt === "yuv420p", `${p.videoCodec} ${p.pixFmt}`);
  add(
    "audio-format",
    p.audioCodec === "aac" && p.sampleRate === 48000 && p.channels === 2 && p.audioBitrate >= 128_000,
    `${p.audioCodec} ${p.sampleRate} Hz, ${p.channels} ch, ${Math.round(p.audioBitrate / 1000)} kbps`,
  );
  add(
    "loudness",
    i.loudnessLufs >= -17.5 && i.loudnessLufs <= -14.5,
    `${i.loudnessLufs.toFixed(1)} LUFS (target -16 ±1.5)`,
  );
  add("true-peak", i.truePeakDb <= -1.0, `${i.truePeakDb.toFixed(1)} dBTP (max -1.0)`);
  add("legibility", i.minContrast >= 7, `lowest contrast ${i.minContrast.toFixed(1)}:1 (min 7:1)`);
  add(
    "layout",
    i.layoutOk,
    i.layoutOk ? "inside the safe area, no overlaps" : "text outside the safe area or overlapping",
  );
  add("rights", i.rightsOk, i.rightsOk ? "recording is publishable" : "recording is not publishable");
  add("assets", i.assetsCleared, i.assetsCleared ? "all assets cleared" : "an asset is not cleared");
  add("reciter-shown", i.reciterShown, "reciter name in the video");
  add("caption-credit", i.captionHasCredit, "source credit in the caption");
  return { passed: c.every((x) => x.ok), checks: c };
}

interface FfprobeStream {
  codec_type?: string;
  codec_name?: string;
  width?: number;
  height?: number;
  r_frame_rate?: string;
  pix_fmt?: string;
  sample_rate?: string;
  channels?: number;
  bit_rate?: string;
}
export interface FfprobeJson {
  streams?: FfprobeStream[];
  format?: { duration?: string };
}

/** Reads the fields the gate needs from `ffprobe -show_streams -show_format -of json`. */
export function parseFfprobe(j: FfprobeJson): Probe {
  const v = j.streams?.find((s) => s.codec_type === "video");
  const a = j.streams?.find((s) => s.codec_type === "audio");
  const [n, d] = (v?.r_frame_rate ?? "0/1").split("/").map(Number);
  return {
    width: v?.width ?? 0,
    height: v?.height ?? 0,
    fps: d ? (n ?? 0) / d : 0,
    durationSec: Number(j.format?.duration ?? 0),
    videoCodec: v?.codec_name ?? "",
    pixFmt: v?.pix_fmt ?? "",
    audioCodec: a?.codec_name ?? "",
    sampleRate: Number(a?.sample_rate ?? 0),
    channels: a?.channels ?? 0,
    audioBitrate: Number(a?.bit_rate ?? 0),
  };
}
