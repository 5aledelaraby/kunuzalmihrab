import type { MiddlewareHandler } from "hono";
import { problem } from "./errors";

/**
 * Authorization layer for future write/admin endpoints (Addendum V2 §8, §11).
 * Authentication will come from Cloudflare Access (designed; needs the account) through an
 * Authenticator. Nothing is mounted yet: the public API is read-only.
 */
export const PERMISSIONS = [
  "content.create",
  "content.edit",
  "content.submit",
  "content.review",
  "content.approve",
  "content.publish",
  "content.deprecate",
  "sources.manage",
  "data.import",
  "users.manage",
  "roles.manage",
  "audit.read",
  "system.operate",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export interface Principal {
  id: string;
  roles: string[];
  permissions: ReadonlySet<Permission>;
}

export interface Authenticator {
  /** Resolve the caller, or null when the request is not authenticated. */
  authenticate(req: Request): Promise<Principal | null>;
}

export type AuthzEnv = { Variables: { principal: Principal | null; requestId: string } };

/** Attach the principal (or null) to the request. */
export const authenticate =
  (auth: Authenticator): MiddlewareHandler<AuthzEnv> =>
  async (c, next) => {
    c.set("principal", await auth.authenticate(c.req.raw));
    await next();
  };

/** 401 when unauthenticated, 403 when the permission is missing. */
export const requirePermission =
  (permission: Permission): MiddlewareHandler<AuthzEnv> =>
  async (c, next) => {
    const p = c.get("principal");
    if (!p) return problem(c, 401, "Authentication required");
    if (!p.permissions.has(permission))
      return problem(c, 403, "Forbidden", `missing permission "${permission}"`);
    await next();
  };
