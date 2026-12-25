import { readFileSync } from "node:fs";
import { test } from "@playwright/test";
test.use({ serviceWorkers: "block" });
const tone = readFileSync(new URL("./fixtures/tone-30s.mp3", import.meta.url));
test("diag: what the engine says after a move in a playing file", async ({ page }) => {
  await page.route(/\.mp3$/, (r) => {
    const m = /bytes=(\d+)-(\d*)/.exec(r.request().headers()["range"] ?? "");
    const headers = { "content-type": "audio/mpeg", "accept-ranges": "bytes" };
    if (!m) return r.fulfill({ body: tone, headers });
    const s = Number(m[1]), e = Math.min(m[2] ? Number(m[2]) : tone.length - 1, tone.length - 1);
    return r.fulfill({ status: 206, body: tone.subarray(s, e + 1), headers: { ...headers, "content-range": `bytes ${s}-${e}/${tone.length}` } });
  });
  await page.goto("/ar/quran/1");
  const out = await page.evaluate(async () => {
    const log: string[] = [];
    const a = document.createElement("audio");
    a.src = "/x.mp3"; document.body.append(a);
    const n = (w: string) => log.push(`${w} t=${a.currentTime.toFixed(2)} rs=${a.readyState} p=${a.paused} s=${a.seeking}`);
    for (const e of ["playing", "waiting", "seeking", "seeked", "pause", "play", "canplay", "timeupdate"]) a.addEventListener(e, () => n(e));
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    a.play().then(() => n("p1 ok"), (e) => n("p1 " + e)); await wait(1500);
    n("-- move"); a.currentTime = 16; a.play().then(() => n("p2 ok"), (e) => n("p2 " + e)); await wait(1500);
    n("-- play only"); a.play().then(() => n("p3 ok"), (e) => n("p3 " + e)); await wait(800);
    n("-- pause, play"); a.pause(); await wait(300); a.play().then(() => n("p4 ok"), (e) => n("p4 " + e)); await wait(1000); n("end");
    return log;
  });
  console.log("DIAG " + test.info().project.name + "\n" + out.join("\n"));
});
