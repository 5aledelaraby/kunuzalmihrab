import { defineConfig, devices } from "@playwright/test";
export default defineConfig({ testDir: ".", timeout: 60000, workers: 2, retries: 1, reporter: "list",
  use: { baseURL: "https://kunuzalmihrab.com", locale: "ar" },
  projects: [
    { name: "iphone", use: { ...devices["iPhone 15 Pro"], deviceScaleFactor: 1 } },
    { name: "laptop", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 768 } } },
  ] });
