/**
 * Silent vertical videos (1080x1920, for Facebook Reels) from the same cards as the pictures: the card's
 * design is reused as it is (social-posts.ts hands over each page), the words appear one after another,
 * then the card is held. No audio: reciter audio waits for written permission (data/licence-register.json).
 *
 *   IDS=a01,d01,h01 pnpm --filter @mihrab/website social:videos
 *
 * Writes mp4 files to the folder in OUT_DIR (default /tmp/social-videos); nothing is added to the site.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const FPS = 24;
const HOLD = 4; // seconds the finished card stays
const OUT = process.env.OUT_DIR ?? "/tmp/social-videos";
const work = mkdtempSync(join(tmpdir(), "social-video-"));
const cardsFile = join(work, "cards.json");

execFileSync("pnpm", ["exec", "tsx", "scripts/social-posts.ts"], {
  cwd: join(import.meta.dirname, ".."),
  env: { ...process.env, CARDS_JSON: cardsFile },
  stdio: "inherit",
});
const cards = JSON.parse(readFileSync(cardsFile, "utf8")) as {
  id: string;
  kind: string;
  quran: boolean;
  html: string;
}[];
const want = (process.env.IDS ?? "").split(",").filter(Boolean);
const picked = want.length ? cards.filter((c) => want.includes(c.id)) : cards;

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
// tsx wraps named functions with a __name helper that the page does not have.

for (const c of picked) {
  await tab.setContent(c.html.replace("height:1350px", "height:1920px"));
  await tab.evaluate("window.__name = (f) => f");
  await tab.evaluate(() => document.fonts.ready);
  const words = await tab.evaluate(
    ({ quran }) => {
      const t = document.getElementById("t")!;
      const box = t.parentElement!;
      for (let s = quran ? 96 : 76; s >= 22; s -= 2) {
        t.style.fontSize = `${s}px`;
        if (t.scrollHeight <= box.clientHeight - 70 && t.scrollWidth <= box.clientWidth) break;
      }
      // Wrap every word in a span (hidden words keep their place) so they can appear one by one.
      const spans: HTMLElement[] = [];
      const walk = (n: Node) => {
        for (const child of [...n.childNodes]) {
          if (child.nodeType === 3) {
            const parts = (child.textContent ?? "").split(/(\s+)/);
            const frag = document.createDocumentFragment();
            for (const p of parts) {
              if (!p.trim()) frag.append(p);
              else {
                const w = document.createElement("span");
                w.textContent = p;
                w.style.display = "inline-block";
                spans.push(w);
                frag.append(w);
              }
            }
            child.replaceWith(frag);
          } else walk(child);
        }
      };
      walk(t);
      const step = Math.min(0.3, 4.5 / spans.length);
      (window as unknown as { __set: (s: number) => void }).__set = (sec: number) => {
        spans.forEach((w, i) => {
          const p = Math.min(1, Math.max(0, (sec - (0.5 + i * step)) / 0.45));
          w.style.opacity = String(p);
          w.style.transform = `translateY(${(1 - p) * 16}px)`;
        });
      };
      return { n: spans.length, step };
    },
    { quran: c.quran },
  );
  const reveal = 0.5 + words.n * words.step + 0.45;
  const frames = Math.ceil(reveal * FPS) + 1;
  const dir = join(work, c.id);
  mkdirSync(dir);
  for (let f = 0; f < frames; f++) {
    await tab.evaluate((s) => (window as unknown as { __set: (s: number) => void }).__set(s), f / FPS);
    await tab.screenshot({
      path: join(dir, `f${String(f).padStart(4, "0")}.jpg`),
      type: "jpeg",
      quality: 90,
    });
  }
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-framerate",
      String(FPS),
      "-i",
      join(dir, "f%04d.jpg"),
      "-f",
      "lavfi",
      "-i",
      "anullsrc=r=44100:cl=stereo",
      "-vf",
      `tpad=stop_mode=clone:stop_duration=${HOLD},format=yuv420p`,
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "20",
      "-r",
      String(FPS),
      "-c:a",
      "aac",
      "-b:a",
      "64k",
      "-shortest",
      "-movflags",
      "+faststart",
      join(OUT, `${c.id}.mp4`),
    ],
    { stdio: "inherit" },
  );
  rmSync(dir, { recursive: true, force: true });
  console.info(`${c.id}: ${words.n} words, ${(reveal + HOLD).toFixed(1)}s`);
}
await browser.close();
rmSync(work, { recursive: true, force: true });
