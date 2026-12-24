import { defineConfig } from "vitest/config";

/** Unit tests of the page scripts (test/); the end-to-end tests in e2e/ are Playwright's. */
export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    // Following a recitation goes through the whole Quran: seconds of real work, more on a busy CI machine.
    testTimeout: 30_000,
  },
});
