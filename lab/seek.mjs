// Does the surah start at the asked ayah when the page changes at the same moment? Every event of the sound, many times.
import { chromium, webkit, devices } from "playwright";
import { versions } from "./lib.mjs";
const WK = process.env.ENGINE === "webkit";
const b = WK ? await webkit.launch() : await chromium.launch({ args: ["--ignore-certificate-errors", "--autoplay-policy=no-user-gesture-required"] });
const run = async (base, path, seed, act, wait) => { const c = await b.newContext({ ...devices["iPhone 15 Pro"], viewport: { width: 402, height: 700 }, ignoreHTTPSErrors: true, serviceWorkers: "block", locale: "ar" }), p = await c.newPage();
  await p.route("**/audio-timing/**", async (r) => { const q = await fetch("https://kunuzalmihrab.com" + new URL(r.request().url()).pathname); await r.fulfill({ status: q.status, contentType: "application/json", body: await q.text() }); });
  await p.addInitScript((seed) => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; for (const [k, v] of Object.entries({ tour: { off: true }, ...seed })) localStorage.setItem("kunuz:v1:" + k, JSON.stringify(v)); }
    window.L = []; const t0 = performance.now(); for (const n of ["loadstart", "emptied", "loadedmetadata", "seeking", "seeked", "playing", "pause", "waiting", "error", "abort"]) document.addEventListener(n, (e) => e.target.tagName === "AUDIO" && L.push(`${Math.round(performance.now() - t0)}:${n}@${e.target.currentTime.toFixed(1)}${e.target.seekable.length ? "/s" + Math.round(e.target.seekable.end(0)) : ""}`), true); document.addEventListener("astro:after-swap", () => L.push(`${Math.round(performance.now() - t0)}:SWAP`)); }, seed);
  await p.goto(base + path, { waitUntil: "load" }); await p.waitForTimeout(2500); await act(p); await p.waitForTimeout(wait); const r = await p.evaluate(() => [+(document.querySelector("audio")?.currentTime ?? -1).toFixed(1), L.join(" ")]); await c.close(); return r; };
const read = { "last-read": { key: "18:24", url: "/ar/quran/18#v18-24", at: 5 } }, heard = { player: { recitationId: 7, reciterId: 7, surahs: [93], index: 0, time: 20, repeat: "off", speed: 1 }, "recent-audio": [{ recitationId: 7, reciterId: 7, surah: 93, at: 9 }] };
for (let i = 0; i < 6; i++) for (const [v, base] of versions()) {
  if (v === "a") { console.log(i, "new home, read 18:24 (471):", ...(await run(base, "/ar", read, (p) => p.locator(".hear").tap(), 7000))); console.log(i, "new home, heard 93 at 20 (27):", ...(await run(base, "/ar", heard, (p) => p.locator(".hear").tap(), 7000))); }
  console.log(i, v, "surah page, ayah 24, no page change:", ...(await run(base, "/ar/quran/18", {}, (p) => p.locator('[data-play-ayah="18:24"]').first().evaluate((x) => x.click()), 7000)));
  console.log(i, v, "surah page, ayah 24, then another page:", ...(await run(base, "/ar/quran/18", {}, (p) => p.evaluate(() => { document.querySelector('[data-play-ayah="18:24"]').click(); document.querySelector(".site-header .brand").click(); }), 7000)));
}
await b.close();
