/** Errors of the Reels Studio core. Each carries a stable code so a stopped job can say exactly why. */
export type ReelsErrorCode =
  | "RIGHTS_MISSING"
  | "RIGHTS_NOT_PUBLISHABLE"
  | "TEXT_MISMATCH"
  | "TIMING_MISSING"
  | "TIMING_WORD_COUNT"
  | "TIMING_INVALID"
  | "GATE_FAILED"
  | "NOT_HELD"
  | "PUBLISH_FAILED";

export class ReelsError extends Error {
  constructor(
    readonly code: ReelsErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ReelsError";
  }
}
