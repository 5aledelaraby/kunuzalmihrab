// Where do the marks under and over the letters land? One vocalized line in several settings, enlarged.
import { chromium, webkit } from "playwright";
import { versions } from "./lib.mjs";
const out = process.argv[2], WK = process.env.ENGINE === "webkit";
const b = WK ? await webkit.launch() : await chromium.launch({ args: ["--ignore-certificate-errors"] });
for (const [v, base] of versions()) {
  const p = await b.newPage({ viewport: { width: 900, height: 900 }, ignoreHTTPSErrors: true });
  await p.goto(base + "/ar/hadith/abudawud/1");
  await p.waitForTimeout(800);
  await p.evaluate(() => {
    const T = "إِسْمَاعِيلُ بْنُ عَبْدِ الْمَلِكِ، عَنْ أَبِي الزُّبَيْرِ، بِسْمِ اللَّهِ";
    const styles = ["", "text-rendering:auto", "text-rendering:geometricPrecision", "font-weight:600", "font-family:'Amiri Quran'", "font-family:'Noto Sans Arabic','DejaVu Sans',sans-serif", "font-kerning:none", "font-feature-settings:'liga' 0"];
    document.body.innerHTML = styles.map((s) => `<p dir=rtl style="font-size:44px;line-height:1.9;margin:0 20px;border-bottom:1px solid #ddd;${s}">${T}</p>`).join("");
  });
  await p.waitForTimeout(800);
  await p.screenshot({ path: `${out}/${v}.png` });
}
await b.close();
