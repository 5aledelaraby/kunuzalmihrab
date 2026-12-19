import { ReelsError } from "./errors";

export type JobStatus =
  "planned" | "rights_ok" | "rendered" | "gated" | "held" | "publishing" | "published" | "failed" | "skipped";
export type JobStep = "none" | "started" | "uploaded" | "finished";

export interface Job {
  key: string;
  platform: string;
  slotDate: string;
  slot: number;
  status: JobStatus;
  step: JobStep;
  recordingId: string;
  template: string;
  palette: string;
  seed: string;
  /** Where the finished MP4 waits (temporary storage, 7-day expiry). */
  videoRef: string;
  caption: string;
  /** Set only by the gate. */
  gatePassed: boolean;
  videoId?: string;
  uploadUrl?: string;
  attempts: number;
  error?: { code: string; message: string };
  updatedAt: string;
  publishedAt?: string;
}

/** One job per platform, day and slot: inserting the same key twice is refused, which prevents duplicate posts. */
export const jobKey = (platform: string, slotDate: string, slot: number): string =>
  `${platform}:${slotDate}:${slot}`;

export interface JobStore {
  get(key: string): Promise<Job | null>;
  /** Returns false if a job with this key already exists. */
  create(job: Job): Promise<boolean>;
  save(job: Job): Promise<void>;
}

export type PublishStatus =
  { phase: "processing" } | { phase: "published" } | { phase: "error"; detail: string };

export interface ReelPublisher {
  start(): Promise<{ videoId: string; uploadUrl: string }>;
  upload(videoId: string, uploadUrl: string, video: Uint8Array): Promise<void>;
  finish(videoId: string, description: string): Promise<void>;
  status(videoId: string): Promise<PublishStatus>;
}

export interface PublishDeps {
  store: JobStore;
  publisher: ReelPublisher;
  loadVideo: (ref: string) => Promise<Uint8Array>;
  /** False while the feature flag is off. */
  enabled: boolean;
  /** The pause switch (KV flag `reels_paused`). */
  isPaused: () => Promise<boolean>;
  now: () => Date;
  sleep: (ms: number) => Promise<void>;
  log: (line: Record<string, unknown>) => void;
  retries?: number;
  statusPolls?: number;
}

async function withRetry<T>(fn: () => Promise<T>, deps: PublishDeps, job: Job, stage: string): Promise<T> {
  const max = deps.retries ?? 3;
  let last: unknown;
  for (let n = 1; n <= max; n++) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      deps.log({
        job: job.key,
        stage,
        attempt: n,
        ok: false,
        error: e instanceof Error ? e.message : String(e),
      });
      if (n < max) await deps.sleep(1000 * 2 ** (n - 1));
    }
  }
  throw last;
}

/**
 * Publishes one held job. Safe to call again: it resumes from the recorded step and never starts a second upload
 * once a video id exists. A failed slot is marked failed, not replaced by another video.
 */
export async function publishJob(deps: PublishDeps, key: string): Promise<Job> {
  const job = await deps.store.get(key);
  if (!job) throw new ReelsError("NOT_HELD", `no job ${key}`);
  if (job.status === "published") return job;
  if (!deps.enabled) {
    deps.log({ job: key, stage: "publish", ok: true, skipped: "disabled" });
    return job;
  }
  if (await deps.isPaused()) {
    deps.log({ job: key, stage: "publish", ok: true, skipped: "paused" });
    return job;
  }
  if (job.status !== "held" && job.status !== "publishing")
    throw new ReelsError("NOT_HELD", `job ${key} is ${job.status}`);
  if (!job.gatePassed) throw new ReelsError("GATE_FAILED", `job ${key} has no passing quality gate`);

  const save = async () => {
    job.updatedAt = deps.now().toISOString();
    await deps.store.save(job);
  };
  job.status = "publishing";
  await save();
  try {
    if (!job.videoId) {
      const r = await withRetry(() => deps.publisher.start(), deps, job, "start");
      job.videoId = r.videoId;
      job.uploadUrl = r.uploadUrl;
      job.step = "started";
      await save();
    }
    const videoId = job.videoId as string;
    if (job.step === "started") {
      const bytes = await deps.loadVideo(job.videoRef);
      await withRetry(() => deps.publisher.upload(videoId, job.uploadUrl ?? "", bytes), deps, job, "upload");
      job.step = "uploaded";
      await save();
    }
    if (job.step === "uploaded") {
      await withRetry(() => deps.publisher.finish(videoId, job.caption), deps, job, "finish");
      job.step = "finished";
      await save();
    }
    const polls = deps.statusPolls ?? 6;
    for (let i = 0; i < polls; i++) {
      const s = await withRetry(() => deps.publisher.status(videoId), deps, job, "status");
      if (s.phase === "published") {
        job.status = "published";
        job.publishedAt = deps.now().toISOString();
        job.error = undefined;
        await save();
        deps.log({ job: key, stage: "publish", ok: true, videoId });
        return job;
      }
      if (s.phase === "error") throw new ReelsError("PUBLISH_FAILED", s.detail);
      await deps.sleep(5000);
    }
    // still processing: stays `publishing`, the next cron tick resumes with the status check only
    deps.log({ job: key, stage: "publish", ok: true, pending: true, videoId });
    return job;
  } catch (e) {
    job.attempts += 1;
    job.status = "failed";
    job.error = {
      code: e instanceof ReelsError ? e.code : "PUBLISH_FAILED",
      message: e instanceof Error ? e.message : String(e),
    };
    await save();
    deps.log({ job: key, stage: "publish", ok: false, code: job.error.code });
    return job;
  }
}
