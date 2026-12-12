import { chromium } from "@playwright/test";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
const errs=[]; p.on("pageerror", e => errs.push(e.message));
await p.goto(`http://127.0.0.1:4321/${process.argv[2]}/hifz`, { waitUntil: "networkidle" });
const t = await p.$$("[role=tab]"); await t[1].click(); await p.waitForTimeout(500);
await (await p.$("[role=tablist]")).scrollIntoViewIfNeeded();
await p.screenshot({ path: `/tmp/hzshot/${process.argv[2]}-tabs.png` });
console.log(errs); await b.close();
