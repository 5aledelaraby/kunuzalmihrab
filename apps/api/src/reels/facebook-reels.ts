import type { PublishStatus, ReelPublisher } from "./jobs";

/**
 * Facebook Reels publisher (three steps: start, upload, finish) and per-Reel insights.
 * Not wired to any route or cron yet. The token is sent in a header or form body, never put in a URL or a log line.
 * Field names of the status response follow Meta's documentation (v25); they must be confirmed once with a draft upload.
 */
export interface FacebookReelsOptions {
  pageId: string;
  token: string;
  apiVersion?: string;
  fetchFn?: typeof fetch;
}

export function createFacebookReelsPublisher(o: FacebookReelsOptions): ReelPublisher {
  const v = o.apiVersion ?? "v25.0";
  const f = o.fetchFn ?? fetch;
  const graph = `https://graph.facebook.com/${v}`;
  const fail = (what: string, status: number, body: unknown): never => {
    const err = (body as { error?: { code?: number; message?: string } } | null)?.error;
    throw new Error(
      `${what} failed (HTTP ${status}${err?.code ? `, code ${err.code}` : ""}): ${err?.message ?? "no message"}`,
    );
  };
  const post = async (url: string, form: Record<string, string>, what: string) => {
    const res = await f(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${o.token}` },
      body: new URLSearchParams(form),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) fail(what, res.status, body);
    return body as Record<string, unknown>;
  };
  return {
    async start() {
      const b = await post(`${graph}/${o.pageId}/video_reels`, { upload_phase: "start" }, "start");
      const videoId = String(b.video_id ?? "");
      const uploadUrl = String(b.upload_url ?? `https://rupload.facebook.com/video-upload/${v}/${videoId}`);
      if (!videoId) throw new Error("start returned no video id");
      return { videoId, uploadUrl };
    },
    async upload(videoId, uploadUrl, video) {
      const res = await f(uploadUrl, {
        method: "POST",
        headers: {
          Authorization: `OAuth ${o.token}`,
          offset: "0",
          file_size: String(video.byteLength),
          "Content-Type": "application/octet-stream",
        },
        body: video,
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || (body as { success?: boolean } | null)?.success === false)
        fail(`upload of ${videoId}`, res.status, body);
    },
    async finish(videoId, description) {
      const b = await post(
        `${graph}/${o.pageId}/video_reels`,
        { upload_phase: "finish", video_id: videoId, video_state: "PUBLISHED", description },
        "finish",
      );
      if (b.success === false) throw new Error("finish was refused");
    },
    async status(videoId): Promise<PublishStatus> {
      const res = await f(`${graph}/${videoId}?fields=status`, {
        headers: { Authorization: `Bearer ${o.token}` },
      });
      const body = (await res.json().catch(() => null)) as { status?: Record<string, unknown> } | null;
      if (!res.ok) fail(`status of ${videoId}`, res.status, body);
      const s = (body?.status ?? {}) as {
        video_status?: string;
        processing_phase?: { status?: string; error?: { message?: string }; errors?: { message?: string }[] };
        publishing_phase?: {
          status?: string;
          publish_status?: string;
          error?: { message?: string };
          errors?: { message?: string }[];
        };
        uploading_phase?: { status?: string };
      };
      const phases = [s.uploading_phase, s.processing_phase, s.publishing_phase];
      if (s.video_status === "error" || phases.some((p) => p?.status === "error")) {
        const msg =
          s.processing_phase?.error?.message ??
          s.publishing_phase?.error?.message ??
          s.processing_phase?.errors?.[0]?.message ??
          s.publishing_phase?.errors?.[0]?.message ??
          "the platform reported an error";
        return { phase: "error", detail: msg };
      }
      if (s.publishing_phase?.status === "complete" || s.publishing_phase?.publish_status === "published")
        return { phase: "published" };
      return { phase: "processing" };
    },
  };
}

/** Reels metrics named in Meta's documentation. The raw answer is stored unmodified; no metric is invented or derived. */
export const REEL_INSIGHT_METRICS = [
  "fb_reels_total_plays",
  "post_video_avg_time_watched",
  "post_video_view_time",
  "post_impressions_unique",
] as const;

export async function fetchReelInsights(o: FacebookReelsOptions, videoId: string): Promise<unknown> {
  const v = o.apiVersion ?? "v25.0";
  const f = o.fetchFn ?? fetch;
  const res = await f(
    `https://graph.facebook.com/${v}/${videoId}/video_insights?metric=${REEL_INSIGHT_METRICS.join(",")}`,
    { headers: { Authorization: `Bearer ${o.token}` } },
  );
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const err = (body as { error?: { code?: number; message?: string } } | null)?.error;
    throw new Error(
      `insights failed (HTTP ${res.status}${err?.code ? `, code ${err.code}` : ""}): ${err?.message ?? "no message"}`,
    );
  }
  return body;
}
