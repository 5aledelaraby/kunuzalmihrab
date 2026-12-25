import { webkit, chromium, devices } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync } from "node:fs";
const O = "/tmp/out/pic/"; mkdirSync(O, { recursive: true });
const stand = () => {
  class N { static permission = "granted"; static requestPermission() { return Promise.resolve("granted"); } }
  const sub = { toJSON: () => ({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "p", auth: "a" } }), unsubscribe: async () => true };
  const ready = Promise.resolve({ pushManager: { getSubscription: async () => sub } });
  Object.assign(window, { Notification: N, PushManager: class {} });
  const t = navigator.serviceWorker ?? new EventTarget(); t.register ??= async () => 0;
  Object.defineProperty(t, "ready", { get: () => ready }); Object.defineProperty(navigator, "serviceWorker", { get: () => t });
};
async function shot(engine, name, { lang = "ar", theme, app = true, press = true, dev, path = "/prayer", at = "[data-remind]" }) {
  const b = await engine.launch(); const c = await b.newContext({ ...dev, timezoneId: "Asia/Ho_Chi_Minh", serviceWorkers: "block" });
  const p = await c.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(String(e))); p.on("console", (m) => { if (m.type() === "warning" || m.type() === "error") errs.push(m.text().slice(0, 300)); });
  await p.addInitScript(({ theme, app }) => { localStorage.setItem("kunuz:v1:tour", JSON.stringify({ off: true })); localStorage.setItem("kunuz:v1:prayer", JSON.stringify({ lat: 21.03, lon: 105.85, label: "هانوي، فيتنام", precise: false, method: "MuslimWorldLeague" })); if (theme) localStorage.setItem("kunuz:v1:theme2", JSON.stringify(theme)); if (app) Object.defineProperty(navigator, "standalone", { get: () => true }); }, { theme, app });
  await p.addInitScript(stand);
  await p.route("**/push/subscription", (r) => r.fulfill({ json: {} }));
  await p.goto(`http://localhost:4321/${lang}${path}`); await p.waitForTimeout(1200);
  if (path === "/prayer" && press) { await p.getByRole("switch").click(); await p.waitForTimeout(700); }
  const box = p.locator(at).first(); await box.evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - innerHeight * 0.62)); await p.waitForTimeout(400);
  await p.screenshot({ path: `${O}${name}.png` });
  const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  let axe = "";
  if (path === "/prayer") { const r = await new AxeBuilder({ page: p }).include("[data-remind]").analyze().catch((e) => ({ violations: [{ id: String(e).slice(0, 80) }] })); axe = r.violations.map((v) => v.id).join(","); }
  console.log(name, "| line:", path === "/prayer" ? await p.locator("[data-remind-say]").textContent() : "", "| too wide:", wide, "| axe:", axe || "clean", "| errors:", errs.join(";") || "none");
  await b.close();
}
const phone = devices["iPhone 15 Pro"], pixel = devices["Pixel 7"], laptop = { viewport: { width: 1280, height: 800 } };
await shot(webkit, "iphone-off", { dev: phone, press: false });
await shot(webkit, "iphone-on", { dev: phone });
await shot(webkit, "iphone-dark", { dev: phone, theme: "dark" });
await shot(webkit, "iphone-safari", { dev: phone, app: false });
await shot(webkit, "iphone-en", { dev: phone, lang: "en" });
await shot(webkit, "iphone-ru-install", { dev: phone, lang: "ru", app: false });
await shot(webkit, "iphone-ur", { dev: phone, lang: "ur" });
await shot(chromium, "android-on", { dev: pixel });
await shot(chromium, "laptop-on", { dev: laptop });
await shot(webkit, "iphone-privacy", { dev: phone, path: "/privacy", at: ".reading ul" });

{ const b = await webkit.launch(); const p = await b.newPage({ viewport: { width: 393, height: 640 }, deviceScaleFactor: 3 }); await p.route("**/lock.html", (r) => r.fulfill({ path: "lock.html", contentType: "text/html" })); await p.goto("http://localhost:4321/lock.html"); await p.waitForTimeout(500); await p.screenshot({ path: O + "iphone-lock-drawing.png" }); await b.close(); }
