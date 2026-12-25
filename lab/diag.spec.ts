import { devices, test, webkit } from "@playwright/test";
for (const pause of [0, 1500]) test(`is the state kept over a reload, pause ${pause}`, async () => {
  const c = await webkit.launchPersistentContext("/tmp/w" + pause, { ...devices["iPhone 15 Pro"], defaultBrowserType: undefined, baseURL: "http://localhost:4321" } as never); const page = c.pages()[0] ?? (await c.newPage());
  page.on("console", (m) => console.log("PAGE", m.text().slice(0, 200)));
  await page.addInitScript(() => {
    class Notification { static permission = "granted"; static requestPermission() { return Promise.resolve("granted"); } }
    const sub = { toJSON: () => ({ endpoint: "https://fcm.googleapis.com/fcm/send/x", keys: { p256dh: "p", auth: "a" } }), unsubscribe: async () => true };
    const ready = Promise.resolve({ pushManager: { getSubscription: async () => sub } });
    Object.assign(window, { Notification, PushManager: class {} });
    Object.defineProperty(navigator, "standalone", { get: () => true });
    const t = navigator.serviceWorker ?? new EventTarget();
    Object.defineProperty(t, "ready", { get: () => ready }); Object.defineProperty(navigator, "serviceWorker", { get: () => t });
    if (!localStorage.getItem("kunuz:v1:prayer")) localStorage.setItem("kunuz:v1:prayer", JSON.stringify({ lat: 30.0444, lon: 31.2357, label: "القاهرة", precise: false, method: "Egyptian" }));
  });
  let sent = 0;
  await page.route("**/push/subscription", (r) => { sent++; return r.fulfill({ json: {} }); });
  const look = async (w: string) => console.log("LOOK", pause, w, "sent", sent, await page.evaluate(async () => { const keys = await caches.keys(); const m = await (await caches.open("kunuz-push")).match("/push/state.json"); const s = m && await m.json(); return JSON.stringify({ keys, n: s?.times?.length, first: s?.times?.[0], sent: s?.sent, now: Math.floor(Date.now() / 60000), on: localStorage.getItem("kunuz:v1:fajr-reminder") }); }));
  await page.goto("/ar/prayer"); await page.getByRole("switch").click();
  await page.locator("[data-remind-say]").filter({ hasText: "القادم" }).waitFor(); await page.waitForTimeout(pause);
  await look("before"); await page.reload(); await page.waitForTimeout(1200); await look("after"); await page.reload(); await page.waitForTimeout(1200); await look("again");
});
