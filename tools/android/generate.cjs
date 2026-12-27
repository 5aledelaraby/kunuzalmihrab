/* eslint-disable -- a standalone Node script, run outside the workspace with @bubblewrap/core (see README.md). */
const { TwaManifest, TwaGenerator, ConsoleLog } = require("@bubblewrap/core");
(async () => {
  const web = await TwaManifest.fromWebManifest("https://kunuzalmihrab.com/manifest.webmanifest");
  // The colours and the version come from here, not from the web manifest: the site's manifest
  // still carries the older white/green pair, and the version code belongs to the build (the
  // workflow passes APP_VERSION_CODE and APP_VERSION_NAME).
  const json = web.toJson();
  json.packageId = "com.kunuzalmihrab.app";
  json.name = "كنوز المحراب";
  json.launcherName = "كنوز المحراب";
  json.appVersionCode = Number(process.env.APP_VERSION_CODE ?? 2);
  json.appVersion = process.env.APP_VERSION_NAME ?? "1.0.1";
  json.themeColor = "#FAFBFA";
  json.backgroundColor = "#075C54";
  json.signingKey = {
    path: process.env.KEYSTORE ?? "upload.jks",
    alias: "upload",
  };
  json.fallbackType = "customtabs";
  json.enableNotifications = false;
  json.generatorApp = "bubblewrap-core";
  const short = ["استمع", "الحفظ", "التجويد", "الصلاة"];
  json.shortcuts?.forEach((sc, i) => (sc.shortName = short[i] ?? sc.shortName));
  const m = new TwaManifest(json);
  const gen = new TwaGenerator();
  await gen.createTwaProject(process.argv[2] ?? "app", m, new ConsoleLog("gen"));
  await m.saveToFile(`${process.argv[2] ?? "app"}/twa-manifest.json`);
  console.log("Android project ready");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
