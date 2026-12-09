import { z } from "zod";

const EnvSchema = z.object({
  ENVIRONMENT: z.enum(["development", "staging", "production"]),
  ALLOW_UNVERIFIED_LICENSES: z.enum(["true", "false"]).default("false"),
  ALLOWED_ORIGINS: z.string().default(""),
  APP_VERSION: z.string().default("0.0.0"),
});

export interface AppConfig {
  environment: "development" | "staging" | "production";
  /** Never true in production, whatever the variable says. */
  allowUnverified: boolean;
  allowedOrigins: string[];
  version: string;
}

/** Parse and validate Worker variables. Misconfiguration fails loudly at startup. */
export function parseConfig(env: Record<string, unknown>): AppConfig {
  const e = EnvSchema.parse(env);
  return {
    environment: e.ENVIRONMENT,
    allowUnverified: e.ENVIRONMENT !== "production" && e.ALLOW_UNVERIFIED_LICENSES === "true",
    allowedOrigins: e.ALLOWED_ORIGINS.split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    version: e.APP_VERSION,
  };
}
