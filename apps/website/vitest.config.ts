import { defineConfig } from "vitest/config";

/** Unit tests of the page scripts (test/); the end-to-end tests in e2e/ are Playwright's. */
export default defineConfig({ test: { include: ["test/**/*.test.ts"] } });
