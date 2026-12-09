/**
 * The subset of Cloudflare D1's API that MIHRAB uses. Repositories depend on this
 * interface, not on D1 directly, so the storage engine can change later
 * (see architecture/database-design.md, "Migration path").
 */
export interface SqlStatement {
  bind(...values: unknown[]): SqlStatement;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<unknown>;
}

export interface SqlDatabase {
  prepare(sql: string): SqlStatement;
  batch(statements: SqlStatement[]): Promise<unknown[]>;
}

/** Raised when content exists but may not be shown (e.g. licence not verified in production). */
export class ContentUnavailableError extends Error {
  constructor(
    message: string,
    readonly reason: "license_unverified" | "license_restricted" | "review_pending",
  ) {
    super(message);
    this.name = "ContentUnavailableError";
  }
}

export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotFoundError";
  }
}

export interface RepositoryOptions {
  /** Show sources whose licence is still "pending" (development/staging only). */
  allowUnverified: boolean;
}

/** "?, ?, ?" for an IN clause. */
export const placeholders = (n: number) => Array.from({ length: n }, () => "?").join(", ");
