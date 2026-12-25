"""Playwright's WebKit has no fake microphone: a tone stands in for it, so the recitation tests run there too."""
import re, sys, pathlib
d = pathlib.Path(sys.argv[1])
FAKE = """async (c?: MediaStreamConstraints) => {
        console.log('LAB tone made', new Error().stack?.split('\\n').slice(0, 4).join(' < '));
        const w = window as unknown as { micCtx?: AudioContext };
        const ctx = (w.micCtx ??= new AudioContext());
        void ctx.resume();
        const out = ctx.createMediaStreamDestination();
        const tone = ctx.createOscillator();
        const gain = ctx.createGain();
        gain.gain.value = 0.4;
        tone.connect(gain).connect(out);
        tone.start();
        // On and off, like Chromium's own fake microphone.
        for (let i = 0; i < 600; i++) gain.gain.setValueAtTime(i % 2 ? 0 : 0.4, ctx.currentTime + i * 0.5);
        void c;
        return out.stream;
      }"""
for n in ["hifz-live.spec.ts", "hifz-voice.spec.ts", "tajweed-check.spec.ts"]:
    f = d / n
    s = f.read_text()
    s = re.sub(r'\n  permissions: \["microphone"\],', "", s)
    s = re.sub(r'\n  launchOptions: \{.*?\n  \},', "", s, flags=re.S)
    if "const ask = devices.getUserMedia.bind(devices);" in s:
        s = s.replace("const ask = devices.getUserMedia.bind(devices);", "const ask = " + FAKE + ";").replace("devices.getUserMedia = async (c) => {", "MediaDevices.prototype.getUserMedia = async (c) => {\n        console.log('LAB mic asked');")
    else:
        s += "\ntest.beforeEach(async ({ page }) => {\n  await page.addInitScript(() => {\n    MediaDevices.prototype.getUserMedia = " + FAKE + ";\n  });\n});\n"
    s += "\ntest.beforeEach(({ page }) => {\n  page.on('console', (m) => console.log('LAB console', m.text().slice(0, 300)));\n  page.on('pageerror', (e) => console.log('LAB error', e.message));\n  page.on('request', (r) => r.url().includes('recite') && console.log('LAB recite', r.postDataBuffer()?.length));\n});\n"
    f.write_text(s)
