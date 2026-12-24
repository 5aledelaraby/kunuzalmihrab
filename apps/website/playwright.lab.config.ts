import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testDir: "lab",
  retries: 0,
  workers: 2,
  use: { baseURL: "http://localhost:4321" },
  projects: [{ name: "iphone", use: { ...devices["iPhone 15 Pro"] } }],
});
