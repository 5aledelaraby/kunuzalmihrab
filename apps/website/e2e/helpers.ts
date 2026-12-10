import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Page } from "@playwright/test";

const root = resolve(import.meta.dirname, "../../..");

/** The verified dataset the site was built from — tests compare rendered text with it. */
export const ayahs = JSON.parse(readFileSync(resolve(root, "data/quran/ayahs.json"), "utf8")) as {
  key: string;
  surah: number;
  ayah: number;
  textUthmani: string;
}[];

const silence = readFileSync(resolve(import.meta.dirname, "fixtures/silence.mp3"));

/** Serve a short silent MP3 for every recitation request (no external audio in tests). */
export async function stubAudio(page: Page, opts: { failPattern?: RegExp } = {}) {
  await page.route("**/*.mp3", (route) => {
    if (opts.failPattern?.test(route.request().url())) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, body: silence, contentType: "audio/mpeg" });
  });
}

/** Open the player's options sheet (reciter, speed, repeat, sleep timer, surahs). */
export async function expandPlayer(page: Page): Promise<void> {
  if (!(await page.locator(".player-sheet").isVisible())) await page.getByTestId("player-options").click();
}
