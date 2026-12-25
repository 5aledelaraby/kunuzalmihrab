import { chromium } from "@playwright/test";
import { execSync } from "node:child_process";
const O = "/tmp/out/"; setTimeout(() => { console.log("stopped: too long"); process.exit(1); }, 420000);
const c = await chromium.launchPersistentContext("/tmp/profile", {
  channel: "chrome", headless: false, viewport: { width: 1200, height: 780 }, locale: "ar-EG", timezoneId: "Asia/Ho_Chi_Minh",
  args: ["--disable-features=SystemNotifications"], ignoreDefaultArgs: ["--disable-component-extensions-with-background-pages", "--disable-background-networking", "--disable-sync"],
});
await c.grantPermissions(["notifications"], { origin: "http://localhost:4321" });
const p = c.pages()[0] ?? (await c.newPage());
const asked = [];
p.on("request", (r) => { const u = new URL(r.url()); if (u.port === "4321" && /^\/(t|geo|push|qf|v1|auth|audio-timing|recite)/.test(u.pathname)) asked.push(r.method() + " " + u.pathname); });
await p.addInitScript(() => {
  localStorage.setItem("kunuz:v1:tour", JSON.stringify({ off: true }));
  if (!localStorage.getItem("kunuz:v1:prayer")) localStorage.setItem("kunuz:v1:prayer", JSON.stringify({ lat: 21.03, lon: 105.85, label: "هانوي، فيتنام", precise: false, method: "MuslimWorldLeague" }));
});
await p.goto("http://localhost:4321/ar/prayer");
await p.waitForTimeout(2500);
console.log("server calls of a visit:", JSON.stringify(asked));
await p.evaluate(() => navigator.serviceWorker.ready.then(() => 1));
const sub = p.waitForResponse("**/push/subscription", { timeout: 60000 });
await p.getByRole("switch").click();
const r = await sub.catch((e) => null);
console.log("subscription:", r?.status()); if (r?.status() !== 200) { for (let i = 0; i < 4 && !(await p.getByRole("switch").isChecked()); i++) { await p.waitForTimeout(6000); await p.getByRole("switch").click(); await p.waitForTimeout(6000); console.log("again:", await p.getByRole("switch").isChecked()); } } await p.waitForTimeout(1500); console.log("line:", await p.locator("[data-remind-say]").textContent());
const notes = () => p.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => ({ title: n.title, body: n.body, tag: n.tag, lang: n.lang, dir: n.dir })));
const until = async (tag, s) => { for (let i = 0; i < s; i++) { const f = (await notes()).find((n) => n.tag === tag); if (f) return f; await p.waitForTimeout(1000); } return null; };
console.log("greeting:", JSON.stringify(await until("hello", 40)));
await p.waitForTimeout(1500);
execSync(`timeout 20 import -window root ${O}real-greeting.png`);
// The same browser asks to be reminded at the next minute; its saved times are moved to match.
console.log("picture taken");
const when = await p.evaluate(async () => {
  const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
  const { endpoint, keys } = s.toJSON();
  const at = Math.floor(Date.now() / 60000) + 2;
  const box = await caches.open("kunuz-push");
  const state = await (await box.match("/push/state.json")).json();
  state.times = [at + 15, ...state.times]; state.sent = at + 15;
  await box.put("/push/state.json", new Response(JSON.stringify(state)));
  const res = await fetch("/push/subscription", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint, p256dh: keys.p256dh, auth: keys.auth, lang: "ar", times: [at, at + 1440] }) });
  return { status: res.status, at, host: new URL(endpoint).host };
});
console.log("asked for", JSON.stringify(when));
// A surah is playing meanwhile, on another page of the site.
await p.goto("http://localhost:4321/ar/quran/2"); await p.waitForTimeout(1500);
await p.locator("[data-play-surah]").first().click();
const sound = () => p.evaluate(() => { const a = document.querySelector("[data-testid=audio]"); return { at: +a.currentTime.toFixed(1), paused: a.paused, same: window.__m === 1, status: document.querySelector(".player")?.dataset.status, url: location.pathname + location.search }; });
await p.evaluate(() => { window.__m = 1; }); await p.waitForTimeout(6000);
console.log("playing:", JSON.stringify(await sound()));
const note = await until("fajr", 170);
console.log("reminder:", JSON.stringify(note), "seconds after its minute:", ((Date.now() - when.at * 60000) / 1000).toFixed(1));
await p.waitForTimeout(1200);
execSync(`timeout 20 import -window root ${O}real-fajr.png`);
console.log("before the press:", JSON.stringify(await sound()));
for (const y of [840, 815, 790, 765]) { if ((await sound()).url.includes("prayer")) break; execSync(`xdotool mousemove 1090 ${y} click 1`); console.log("pressed at", y); await p.waitForTimeout(2500); }
const a = await sound(); await p.waitForTimeout(3000); const b = await sound();
console.log("after the press:", JSON.stringify(a), JSON.stringify(b), "tabs:", c.pages().length);
await p.screenshot({ path: O + "after-press.png" });
console.log("the next weeks were sent:", JSON.stringify(await p.evaluate(async () => { const s = await (await (await caches.open("kunuz-push")).match("/push/state.json")).json(); return Math.round((s.sent - Date.now() / 60000) / 1440); })), "days ahead");
// How often is a brand new address refused at first?
const rounds = await p.evaluate(async () => {
  const { pushManager } = await navigator.serviceWorker.ready; const { key } = await (await fetch("/push/key")).json(); const out = [];
  for (let i = 0; i < 6; i++) { await (await pushManager.getSubscription())?.unsubscribe(); const s = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (x) => x.charCodeAt(0)) }); const { endpoint, keys } = s.toJSON(); const t = performance.now(); const r = await fetch("/push/subscription", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint, p256dh: keys.p256dh, auth: keys.auth, lang: "ar", times: [Math.floor(Date.now() / 60000) + 600] }) }); out.push(r.status + " in " + Math.round(performance.now() - t) + " ms"); }
  return out;
});
console.log("new addresses:", rounds.join(", "));
await c.close();
