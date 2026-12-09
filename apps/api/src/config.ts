import { z } from "zod";

const EnvSchema = z.object({
  ENVIRONMENT: z.enum(["development", "staging", "production"]),
  ALLOW_UNVERIFIED_LICENSES: z.enum(["true", "false"]).default("false"),
  /**
   * Owner decision 2026-12-09: production shows licence-pending content without scholarly
   * review. Must be set together with ALLOW_UNVERIFIED_LICENSES; either alone does nothing.
   */
  PUBLISH_PENDING_IN_PRODUCTION: z.enum(["true", "false"]).default("false"),
  ALLOWED_ORIGINS: z.string().default(""),
  APP_VERSION: z.string().default("0.0.0"),
});

export interface AppConfig {
  environment: "development" | "staging" | "production";
  /** True in production only when PUBLISH_PENDING_IN_PRODUCTION is also "true". */
  allowUnverified: boolean;
  allowedOrigins: string[];
  version: string;
}

/** Parse and validate Worker variables. Misconfiguration fails loudly at startup. */
export function parseConfig(env: Record<string, unknown>): AppConfig {
  const e = EnvSchema.parse(env);
  return {
    environment: e.ENVIRONMENT,
    allowUnverified:
      e.ALLOW_UNVERIFIED_LICENSES === "true" &&
      (e.ENVIRONMENT !== "production" || e.PUBLISH_PENDING_IN_PRODUCTION === "true"),
    allowedOrigins: e.ALLOWED_ORIGINS.split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    version: e.APP_VERSION,
  };
}
