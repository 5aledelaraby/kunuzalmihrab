/* eslint-disable -- a standalone Node script, run outside the workspace with @bubblewrap/core (see README.md). */
const { TwaManifest, TwaGenerator, ConsoleLog } = require("@bubblewrap/core");
(async () => {
  const m = await TwaManifest.fromWebManifest("https://kunuzalmihrab.com/manifest.webmanifest");
  m.packageId = "com.kunuzalmihrab.app";
  m.name = "كنوز المحراب";
  m.launcherName = "كنوز المحراب";
  m.appVersionCode = 1;
  m.appVersionName = "1.0.0";
  m.signingKey = { path: process.env.KEYSTORE ?? "upload.jks", alias: "upload" };
  m.fallbackType = "customtabs";
  m.enableNotifications = false;
  m.generatorApp = "bubblewrap-core";
  const short = ["استمع", "الحفظ", "التجويد", "الصلاة"];
  m.shortcuts.forEach((sc, i) => (sc.shortName = short[i] ?? sc.shortName));
  const gen = new TwaGenerator();
  await gen.createTwaProject(process.argv[2] ?? "app", m, new ConsoleLog("gen"));
  await m.saveToFile(`${process.argv[2] ?? "app"}/twa-manifest.json`);
  console.log("Android project ready");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
