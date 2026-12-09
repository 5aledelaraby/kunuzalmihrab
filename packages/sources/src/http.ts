import type { z } from "zod";

export type ProviderErrorCode = "network" | "timeout" | "http" | "schema";

/** Typed failure from an external provider. Never swallowed: callers decide how to degrade. */
export class ProviderError extends Error {
  constructor(
    readonly provider: string,
    readonly code: ProviderErrorCode,
    message: string,
    readonly url: string,
    readonly status?: number,
  ) {
    super(`[${provider}] ${code}: ${message} (${url})`);
    this.name = "ProviderError";
  }
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface HttpOptions {
  provider: string;
  fetch?: FetchLike;
  timeoutMs?: number;
  retries?: number;
  /** Delay before retry n (1-based). */
  backoffMs?: (attempt: number) => number;
  userAgent?: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** GET a JSON document and validate it. Retries network/5xx/429 errors; never retries schema errors. */
export async function getJson<S extends z.ZodTypeAny>(
  url: string,
  schema: S,
  opts: HttpOptions,
): Promise<z.infer<S>> {
  const doFetch = opts.fetch ?? globalThis.fetch;
  const retries = opts.retries ?? 3;
  const backoff = opts.backoffMs ?? ((n: number) => 500 * 2 ** (n - 1));
  let lastError: ProviderError | undefined;

  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) await sleep(backoff(attempt));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 20_000);
    let res: Response;
    try {
      res = await doFetch(url, {
        signal: controller.signal,
        headers: { accept: "application/json", ...(opts.userAgent ? { "user-agent": opts.userAgent } : {}) },
        redirect: "follow",
      });
    } catch (err) {
      const aborted = controller.signal.aborted;
      lastError = new ProviderError(opts.provider, aborted ? "timeout" : "network", String(err), url);
      continue;
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) {
      lastError = new ProviderError(opts.provider, "http", `HTTP ${res.status}`, url, res.status);
      if (res.status === 429 || res.status >= 500) continue;
      throw lastError;
    }
    let body: unknown;
    try {
      body = await res.json();
    } catch (err) {
      throw new ProviderError(opts.provider, "schema", `invalid JSON: ${String(err)}`, url, res.status);
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      throw new ProviderError(
        opts.provider,
        "schema",
        parsed.error.issues
          .slice(0, 3)
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; "),
        url,
        res.status,
      );
    }
    return parsed.data;
  }
  throw lastError ?? new ProviderError(opts.provider, "network", "unknown failure", url);
}
