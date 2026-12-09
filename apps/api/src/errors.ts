import { ContentUnavailableError, NotFoundError } from "@mihrab/database";
import type { Problem } from "@mihrab/contracts";
import type { Context } from "hono";
import type { ZodError } from "zod";

export class ValidationError extends Error {
  constructor(readonly issues: { path: string; message: string }[]) {
    super("Invalid request parameters");
    this.name = "ValidationError";
  }
  static fromZod(err: ZodError, prefix: string) {
    return new ValidationError(
      err.issues.map((i) => ({ path: [prefix, ...i.path].join("."), message: i.message })),
    );
  }
}

export function problem(
  c: Context,
  status: number,
  title: string,
  detail?: string,
  errors?: Problem["errors"],
) {
  const body: Problem = {
    type:
      status === 451
        ? "urn:kunuz-al-mihrab:problem:licence-unverified"
        : status === 403 && title.startsWith("Not yet published")
          ? "urn:kunuz-al-mihrab:problem:review-pending"
          : "about:blank",
    title,
    status,
    requestId: c.get("requestId") ?? "unknown",
    ...(detail ? { detail } : {}),
    ...(errors ? { errors } : {}),
  };
  return c.json(body, status as 400, {
    "content-type": "application/problem+json; charset=utf-8",
    "cache-control": "no-store",
  });
}

/** Central error mapping. Unexpected errors are logged with the request id and never leak internals. */
export function handleError(err: unknown, c: Context) {
  if (err instanceof ValidationError) return problem(c, 400, "Bad request", err.message, err.issues);
  if (err instanceof NotFoundError) return problem(c, 404, "Not found", err.message);
  if (err instanceof ContentUnavailableError)
    return err.reason === "review_pending"
      ? problem(c, 403, "Not yet published: awaiting editorial and scholarly review", err.message)
      : problem(c, 451, "Unavailable until licence is verified", err.message);
  console.error(
    JSON.stringify({
      level: "error",
      requestId: c.get("requestId"),
      path: c.req.path,
      error: err instanceof Error ? { name: err.name, message: err.message, stack: err.stack } : String(err),
    }),
  );
  return problem(c, 500, "Internal error", "An unexpected error occurred. It has been logged.");
}
