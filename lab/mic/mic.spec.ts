import { test } from "@playwright/test";
test("does sound run at all here", async ({ page }) => {
  await page.setContent("<button>go</button>");
  await page.evaluate(() => {
    document.querySelector("button")!.addEventListener("click", async () => {
      const a = new AudioContext();
      await Promise.race([a.resume(), new Promise((r) => setTimeout(r, 1500))]);
      const out = a.createMediaStreamDestination();
      const tone = a.createOscillator();
      tone.connect(out);
      tone.start();
      const b = new AudioContext();
      await Promise.race([b.resume(), new Promise((r) => setTimeout(r, 1500))]);
      const level = async (node: AudioNode, ctx: AudioContext) => {
        const an = ctx.createAnalyser();
        node.connect(an);
        await new Promise((r) => setTimeout(r, 1000));
        const buf = new Float32Array(an.fftSize);
        an.getFloatTimeDomainData(buf);
        return Math.max(...buf);
      };
      const t0 = [a.currentTime, b.currentTime];
      const direct = await level(tone, a);
      const through = await level(b.createMediaStreamSource(out.stream), b);
      (window as unknown as { said: string }).said = JSON.stringify({ states: [a.state, b.state], t0, t1: [a.currentTime, b.currentTime], direct, through });
    });
  });
  await page.click("button");
  await page.waitForFunction(() => (window as unknown as { said?: string }).said, null, { timeout: 15000 });
  console.log("SOUND", await page.evaluate(() => (window as unknown as { said: string }).said));
});
