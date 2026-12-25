import { chromium } from "@playwright/test";
for (let n = 0; n < 6; n++) {
  const c = await chromium.launchPersistentContext("/tmp/f" + n, { channel: "chrome", headless: false, ignoreDefaultArgs: ["--disable-background-networking", "--disable-sync"] });
  await c.grantPermissions(["notifications"], { origin: "http://localhost:4321" });
  const p = c.pages()[0]; await p.goto("http://localhost:4321/ar/x/").catch(() => {}); 
  const r = await Promise.race([new Promise((r) => setTimeout(() => r("too long"), 75000)), p.evaluate(async () => {
    window.__s = "register"; await navigator.serviceWorker.register("/sw.js"); window.__s = "key"; const { pushManager } = await navigator.serviceWorker.ready; const { key } = await (await fetch("/push/key")).json();
    window.__s = "subscribe"; const t0 = performance.now(); const s = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (x) => x.charCodeAt(0)) }); const { endpoint, keys } = s.toJSON(); const t = performance.now(); window.__s = "server";
    const r = await fetch("/push/subscription", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint, p256dh: keys.p256dh, auth: keys.auth, lang: "ar", times: [Math.floor(Date.now() / 60000) + 600] }) });
    return "address in " + Math.round(t - t0) + " ms, server " + r.status + " in " + Math.round(performance.now() - t) + " ms";
  }).catch((e) => String(e).slice(0, 200))]);
  console.log("fresh browser", n, r, r === "too long" ? await Promise.race([p.evaluate(() => window.__s), new Promise((r) => setTimeout(() => r("?"), 2000))]) : ""); await Promise.race([c.close(), new Promise((r) => setTimeout(r, 4000))]);
}
process.exit(0);
