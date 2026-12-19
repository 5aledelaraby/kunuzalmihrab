import { describe, expect, it } from "vitest";
import {
  createFacebookReelsPublisher,
  fetchReelInsights,
  jobKey,
  publishJob,
  type Job,
  type JobStore,
  type PublishDeps,
  type ReelPublisher,
} from "../src/reels";

const memStore = (): JobStore & { jobs: Map<string, Job> } => {
  const jobs = new Map<string, Job>();
  return {
    jobs,
    get: async (k) => (jobs.get(k) ? structuredClone(jobs.get(k) as Job) : null),
    create: async (j) => (jobs.has(j.key) ? false : (jobs.set(j.key, structuredClone(j)), true)),
    save: async (j) => void jobs.set(j.key, structuredClone(j)),
  };
};
const job = (over: Partial<Job> = {}): Job => ({
  key: jobKey("facebook-reels", "2026-12-20", 0),
  platform: "facebook-reels",
  slotDate: "2026-12-20",
  slot: 0,
  status: "held",
  step: "none",
  recordingId: "qf:7:112",
  template: "niche",
  palette: "emerald",
  seed: "s",
  videoRef: "reels/held/1.mp4",
  caption: "caption",
  gatePassed: true,
  attempts: 0,
  updatedAt: "",
  ...over,
});
const fakePublisher = (
  log: string[],
  opts: { failStart?: number; status?: ("processing" | "published" | "error")[] } = {},
): ReelPublisher => {
  let starts = 0;
  const seq = [...(opts.status ?? ["published"])];
  return {
    start: async () => {
      starts += 1;
      log.push("start");
      if (opts.failStart && starts <= opts.failStart) throw new Error("temporary");
      return { videoId: "V1", uploadUrl: "https://rupload.example/V1" };
    },
    upload: async () => void log.push("upload"),
    finish: async (_id, d) => void log.push("finish:" + d),
    status: async () => {
      log.push("status");
      const s = seq.shift() ?? "published";
      return s === "error" ? { phase: "error", detail: "bad aspect ratio" } : { phase: s };
    },
  };
};
const deps = (store: JobStore, publisher: ReelPublisher, over: Partial<PublishDeps> = {}): PublishDeps => ({
  store,
  publisher,
  loadVideo: async () => new Uint8Array([1, 2, 3]),
  enabled: true,
  isPaused: async () => false,
  now: () => new Date("2026-12-20T05:00:00Z"),
  sleep: async () => {},
  log: () => {},
  ...over,
});

describe("publishing a held job", () => {
  it("publishes once: start, upload, finish, status", async () => {
    const s = memStore();
    const log: string[] = [];
    const j = job();
    await s.create(j);
    const r = await publishJob(deps(s, fakePublisher(log)), j.key);
    expect(r.status).toBe("published");
    expect(log).toEqual(["start", "upload", "finish:caption", "status"]);
    // calling again does nothing more
    await publishJob(deps(s, fakePublisher(log)), j.key);
    expect(log).toHaveLength(4);
  });
  it("refuses a second job for the same slot", async () => {
    const s = memStore();
    expect(await s.create(job())).toBe(true);
    expect(await s.create(job())).toBe(false);
  });
  it("does nothing when disabled or paused", async () => {
    for (const over of [{ enabled: false }, { isPaused: async () => true }]) {
      const s = memStore();
      const log: string[] = [];
      const j = job();
      await s.create(j);
      const r = await publishJob(deps(s, fakePublisher(log), over), j.key);
      expect(r.status).toBe("held");
      expect(log).toEqual([]);
    }
  });
  it("never publishes a job whose gate did not pass or that is not held", async () => {
    const s = memStore();
    const j = job({ gatePassed: false });
    await s.create(j);
    await expect(publishJob(deps(s, fakePublisher([])), j.key)).rejects.toThrowError(/quality gate/);
    const k = job({ key: "x:1", status: "rendered" });
    await s.create(k);
    await expect(publishJob(deps(s, fakePublisher([])), k.key)).rejects.toThrowError(/is rendered/);
  });
  it("retries a temporary failure and keeps going", async () => {
    const s = memStore();
    const log: string[] = [];
    const j = job();
    await s.create(j);
    const r = await publishJob(deps(s, fakePublisher(log, { failStart: 2 })), j.key);
    expect(r.status).toBe("published");
    expect(log.filter((x) => x === "start")).toHaveLength(3);
  });
  it("marks the slot failed after the retries and records why; it does not substitute another video", async () => {
    const s = memStore();
    const log: string[] = [];
    const j = job();
    await s.create(j);
    const r = await publishJob(deps(s, fakePublisher(log, { failStart: 9 })), j.key);
    expect(r.status).toBe("failed");
    expect(r.error?.message).toBe("temporary");
    expect(r.videoId).toBeUndefined();
  });
  it("reports a platform error and stops", async () => {
    const s = memStore();
    const j = job();
    await s.create(j);
    const r = await publishJob(deps(s, fakePublisher([], { status: ["error"] })), j.key);
    expect(r.status).toBe("failed");
    expect(r.error).toEqual({ code: "PUBLISH_FAILED", message: "bad aspect ratio" });
  });
  it("resumes from the recorded step and never starts a second upload once a video id exists", async () => {
    const s = memStore();
    const log: string[] = [];
    const j = job({ status: "publishing", step: "uploaded", videoId: "V1", uploadUrl: "u" });
    await s.create(j);
    const r = await publishJob(deps(s, fakePublisher(log)), j.key);
    expect(r.status).toBe("published");
    expect(log).toEqual(["finish:caption", "status"]);
  });
  it("leaves a still-processing Reel as publishing so the next tick only checks its status", async () => {
    const s = memStore();
    const j = job();
    await s.create(j);
    const r = await publishJob(deps(s, fakePublisher([], { status: Array(6).fill("processing") })), j.key);
    expect(r.status).toBe("publishing");
    expect(r.step).toBe("finished");
  });
});

describe("Facebook Reels publisher", () => {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetchFn = (async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const body = url.includes("rupload")
      ? { success: true }
      : url.includes("fields=status")
        ? { status: { video_status: "ready", publishing_phase: { status: "complete" } } }
        : url.includes("video_insights")
          ? { data: [{ name: "fb_reels_total_plays", values: [{ value: 10 }] }] }
          : {
              video_id: "V9",
              upload_url: "https://rupload.facebook.com/video-upload/v25.0/V9",
              success: true,
            };
    return new Response(JSON.stringify(body), { status: 200 });
  }) as unknown as typeof fetch;
  const o = { pageId: "123", token: "SECRET-TOKEN", fetchFn };

  it("uses the three documented steps and keeps the token out of every URL", async () => {
    const p = createFacebookReelsPublisher(o);
    const { videoId, uploadUrl } = await p.start();
    await p.upload(videoId, uploadUrl, new Uint8Array(5));
    await p.finish(videoId, "desc");
    expect(await p.status(videoId)).toEqual({ phase: "published" });
    expect(calls.map((c) => c.url)).toEqual([
      "https://graph.facebook.com/v25.0/123/video_reels",
      "https://rupload.facebook.com/video-upload/v25.0/V9",
      "https://graph.facebook.com/v25.0/123/video_reels",
      "https://graph.facebook.com/v25.0/V9?fields=status",
    ]);
    expect(calls.every((c) => !c.url.includes("SECRET-TOKEN"))).toBe(true);
    expect((calls[1]?.init?.headers as Record<string, string>).file_size).toBe("5");
    expect(String(calls[2]?.init?.body)).toContain("video_state=PUBLISHED");
  });
  it("turns an API error into a message without the token", async () => {
    const p = createFacebookReelsPublisher({
      ...o,
      fetchFn: (async () =>
        new Response(JSON.stringify({ error: { code: 1363128, message: "Invalid duration" } }), {
          status: 400,
        })) as unknown as typeof fetch,
    });
    const e = await p.start().catch((x: Error) => x);
    expect((e as Error).message).toBe("start failed (HTTP 400, code 1363128): Invalid duration");
    expect((e as Error).message).not.toContain("SECRET");
  });
  it("reads the documented error shape (processing_phase.error.message)", async () => {
    const p = createFacebookReelsPublisher({
      ...o,
      fetchFn: (async () =>
        new Response(
          JSON.stringify({
            status: {
              video_status: "error",
              processing_phase: { status: "error", error: { message: "Bad aspect ratio" } },
            },
          }),
          { status: 200 },
        )) as unknown as typeof fetch,
    });
    expect(await p.status("V9")).toEqual({ phase: "error", detail: "Bad aspect ratio" });
  });
  it("reads insights without changing them", async () => {
    const r = (await fetchReelInsights(o, "V9")) as { data: { name: string }[] };
    expect(r.data[0]?.name).toBe("fb_reels_total_plays");
  });
});
