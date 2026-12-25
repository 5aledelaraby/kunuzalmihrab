import sys
p = sys.argv[1]
s = open(p).read()
s = s.replace("""async function open(page: Page) {
""", """async function open(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __l: string[] };
    w.__l = [];
    const t0 = Date.now();
    for (const e of ["playing","waiting","stalled","seeking","seeked","pause","play","ended","loadstart","loadedmetadata","canplay","error","emptied","timeupdate","suspend"])
      document.addEventListener(e, (ev) => {
        const a = ev.target as HTMLAudioElement;
        if (a.tagName !== "AUDIO") return;
        w.__l.push(`${Date.now() - t0} ${e} t=${a.currentTime.toFixed(2)} rs=${a.readyState} p=${+a.paused} s=${+a.seeking} e=${+a.ended} ${document.querySelector(".player")?.getAttribute("data-status")}`);
      }, true);
    const say = (x: string) => w.__l.push(`${Date.now() - t0} ${x}`);
    for (const e of ["pointerdown","mousedown","pointerup","mouseup","click","pointercancel"])
      window.addEventListener(e, (ev) => {
        const el = ev.target as HTMLElement;
        say(`## ${e} on ${el.tagName}.${typeof el.className === "string" ? el.className : "svg"} ${el.closest?.("[data-play-ayah]")?.getAttribute("data-play-ayah") ?? "-"} at ${(ev as MouseEvent).clientY} scroll=${scrollY} compact=${document.querySelector(".reader-bar")?.classList.contains("is-compact")}`);
      }, true);
    let lastY = -1;
    window.addEventListener("scroll", () => { if (Math.abs(scrollY - lastY) > 4) { lastY = scrollY; say(`## scroll ${scrollY}`); } }, true);
    const f = window.fetch.bind(window);
    window.fetch = async (...a: Parameters<typeof fetch>) => {
      const u = String((a[0] as Request).url ?? a[0]);
      if (!/timing|catalog/.test(u)) return f(...a);
      say(`## fetch ${u.slice(-30)}`);
      try { const r = await f(...a); say(`## answer ${r.status} ${u.slice(-30)}`); return r; }
      catch (e) { say(`## failed ${e} ${u.slice(-30)}`); throw e; }
    };
    window.addEventListener("error", (e) => say(`## error ${e.message}`));
    window.addEventListener("unhandledrejection", (e) => say(`## rejection ${e.reason}`));
  });
""", 1)
s += """
test.afterEach(async ({ page }, info) => {
  if (info.status === info.expectedStatus) return;
  const l = await page.evaluate(() => {
    const a = document.querySelector("audio")!;
    return [...(window as unknown as { __l: string[] }).__l.slice(-110), `NOW t=${a.currentTime} rs=${a.readyState} ns=${a.networkState} p=${a.paused} s=${a.seeking} e=${a.ended} status=${document.querySelector(".player")?.getAttribute("data-status")} toast=${document.querySelector(".player-toast")?.textContent}`];
  });
  const m = await page.evaluate(async () => {
    const out: string[] = [];
    const el = document.querySelector('[data-play-ayah="1:3"]');
    const st = Date.now();
    for (let i = 0; i < 24; i++) {
      await Promise.race([new Promise((r) => requestAnimationFrame(r)), new Promise((r) => setTimeout(r, 1000))]);
      const r = el?.getBoundingClientRect();
      out.push(`MOVE ${Date.now() - st} y=${r?.top} x=${r?.left} w=${r?.width} h=${r?.height} scroll=${scrollY} doc=${document.documentElement.scrollHeight}`);
    }
    out.push("ANIM " + document.getAnimations().map((a) => { const e = (a.effect as KeyframeEffect)?.target; return `${e?.tagName}.${e?.className}:${a.playState}`; }).slice(0, 15).join(" | "));
    return out;
  }).catch((e) => ["MOVE error " + e]);
  l.push(...m);
  console.log("TRACE " + info.title + "\\n" + l.join("\\n") + "\\nENDTRACE");
});
"""
open(p, "w").write(s)
