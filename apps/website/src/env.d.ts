/// <reference types="astro/client" />

interface ImportMetaEnv {
  readonly MIHRAB_ENV?: "development" | "staging" | "production";
  readonly MIHRAB_ALLOW_UNVERIFIED?: "true" | "false";
  readonly PUBLIC_API_URL?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
