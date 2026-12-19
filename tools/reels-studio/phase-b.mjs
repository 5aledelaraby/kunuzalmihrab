/* global window, document, console, process */
// Reels Studio, Phase B: three visual directions rendered from one template.
// Internal review only. Nothing is published. Audio is fetched for the test and deleted afterwards.
// usage: node tools/reels-studio/phase-b.mjs <outDir> [world ...]
import { createRequire } from "node:module";
import { spawn, execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const require = createRequire(path.join(repo, "apps/website/package.json"));
const { chromium } = require("playwright");

const out = path.resolve(process.argv[2] ?? "/tmp/phase-b");
const worlds = process.argv.slice(3).length ? process.argv.slice(3) : ["geometry", "light", "niche"];
const FPS = 30;
const W = 1080;
const H = 1920;
mkdirSync(out, { recursive: true });
const work = path.join(out, "work");
mkdirSync(work, { recursive: true });

// 1. canonical text (verbatim from the repository dataset) and test recitation audio
const ayahs = JSON.parse(readFileSync(path.join(repo, "data/quran/ayahs.json"), "utf8"));
const surah = 112;
const verses = [1, 2, 3, 4].map((n) => ayahs.find((a) => a.surah === surah && a.ayah === n));
const files = [];
for (const v of verses) {
  const f = path.join(work, `${String(surah).padStart(3, "0")}${String(v.ayah).padStart(3, "0")}.mp3`);
  if (!existsSync(f)) {
    execFileSync("curl", ["-sf", "-o", f, `https://verses.quran.com/Alafasy/mp3/${path.basename(f)}`]);
  }
  files.push(f);
}
const dur = files.map((f) =>
  Number(
    execFileSync("ffprobe", [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "csv=p=0",
      f,
    ]).toString(),
  ),
);
const PRE = 0.9;
const GAP = 0.5;
const timeline = [];
let cursor = PRE;
verses.forEach((v, i) => {
  timeline.push({ key: v.key, text: v.textUthmani, start: cursor, end: cursor + dur[i] });
  cursor += dur[i] + GAP;
});
const total = Math.ceil((cursor - GAP + 1.3) * FPS) / FPS;

// 2. mixed audio (48 kHz stereo, normalised) and its loudness envelope
const mix = path.join(work, "mix.m4a");
const inputs = files.flatMap((f) => ["-i", f]);
const delays = timeline
  .map((t, i) => `[${i}:a]adelay=${Math.round(t.start * 1000)}|${Math.round(t.start * 1000)}[a${i}]`)
  .join(";");
const labels = timeline.map((_, i) => `[a${i}]`).join("");
execFileSync("ffmpeg", [
  "-y",
  "-v",
  "error",
  ...inputs,
  "-filter_complex",
  `${delays};${labels}amix=inputs=${files.length}:normalize=0,apad=whole_dur=${total},atrim=0:${total},aresample=48000,aformat=channel_layouts=stereo,loudnorm=I=-16:TP=-1.5:LRA=11`,
  "-c:a",
  "aac",
  "-b:a",
  "192k",
  "-ar",
  "48000",
  mix,
]);
const raw = execFileSync(
  "ffmpeg",
  ["-v", "error", "-i", mix, "-ac", "1", "-ar", "8000", "-f", "s16le", "-"],
  { maxBuffer: 1 << 28 },
);
const samples = new Int16Array(raw.buffer, raw.byteOffset, Math.floor(raw.byteLength / 2));
const per = Math.round(8000 / FPS);
const nF = Math.ceil(total * FPS);
let env = [];
for (let i = 0; i < nF; i++) {
  let s = 0;
  const a = i * per;
  const b = Math.min(samples.length, a + per * 2);
  for (let j = a; j < b; j++) s += samples[j] * samples[j];
  env.push(Math.sqrt(s / Math.max(1, b - a)));
}
const sorted = [...env].sort((x, y) => x - y);
const ref = sorted[Math.floor(sorted.length * 0.95)] || 1;
env = env.map((v) => Math.min(1, v / ref));
let sm = 0;
env = env.map((v) => (sm = sm + (v - sm) * (v > sm ? 0.45 : 0.12)));

// 3. template page (fonts self-hosted from the repository's npm packages)
const font = (p) => "file://" + path.join(repo, "apps/website/node_modules/@fontsource", p);
const html = `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><style>
@font-face{font-family:Q;src:url(${font("amiri-quran/files/amiri-quran-arabic-400-normal.woff2")})}
@font-face{font-family:P;font-weight:400;src:url(${font("ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-400-normal.woff2")})}
@font-face{font-family:P;font-weight:700;src:url(${font("ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-700-normal.woff2")})}
@font-face{font-family:I;font-weight:100 900;src:url(${font("../@fontsource-variable/inter/files/inter-latin-wght-normal.woff2")})}
html,body{margin:0;background:#0a2a24;width:${W}px;height:${H}px;overflow:hidden}
canvas{position:absolute;left:0;top:0}
.v{position:absolute;left:150px;width:780px;top:560px;height:480px;display:flex;align-items:center;justify-content:center;text-align:center;font-family:Q;color:#F6F2E9;line-height:2.05;opacity:0}
.ref{position:absolute;left:0;width:${W}px;top:470px;text-align:center;font-family:P;font-weight:400;font-size:40px;color:#D3B77A;letter-spacing:2px}
.cred{position:absolute;left:0;width:${W}px;text-align:center;font-family:P,I}
.lat{font-family:I,P}
.band{position:absolute;left:0;top:1590px;width:${W}px;height:330px;background:#16866C;text-align:center;font-family:P;color:#fff}
.band .n{font-weight:700;font-size:96px;line-height:1;margin-top:78px}
.band .u{font-family:I,P;font-weight:400;font-size:40px;margin-top:22px;opacity:.92;direction:ltr}
</style><body>
<canvas id="c" width="${W}" height="${H}"></canvas>
<div class="ref" id="ref"></div>
<div id="vs"></div>
<div class="cred" style="top:1380px;font-weight:700;font-size:54px;color:#D3B77A">الشيخ مشاري راشد العفاسي</div>
<div class="cred" style="top:1458px;font-weight:400;font-size:42px;color:#F6F2E9">سورة الإخلاص · الآيات ١–٤</div>
<div class="cred lat" style="top:1520px;font-weight:400;font-size:25px;color:#F6F2E9;opacity:.62;direction:ltr">Audio: Quran Foundation (Quran.com) · Reciter: Mishari Rashid al-Afasy</div>
<div class="band"><div class="n">كنوز المحراب</div><div class="u">kunuzalmihrab.com</div></div>
<script>
const P=${JSON.stringify({ timeline, env, total, FPS })};
const ctx=document.getElementById('c').getContext('2d');
const W=${W},H=${H};
const AD=n=>String(n).replace(/\\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
const vs=document.getElementById('vs');
P.timeline.forEach((t,i)=>{const d=document.createElement('div');d.className='v';d.id='v'+i;d.textContent=t.text;
 const L=t.text.length;d.dataset.fs=(L<22?104:L<40?84:74);d.style.fontSize=d.dataset.fs+'px';vs.appendChild(d)});
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=x=>x*x*(3-2*x);
function eAt(t){const f=t*P.FPS;const i=Math.floor(f);const a=P.env[Math.min(i,P.env.length-1)]||0;const b=P.env[Math.min(i+1,P.env.length-1)]||0;return a+(b-a)*(f-i)}
let WORLD='geometry';
function rnd(s){let x=Math.sin(s*127.1)*43758.5453;return x-Math.floor(x)}
function archPath(c,inset,sx=1,cx=540,by=1280){
 const k=inset;c.beginPath();
 c.moveTo(140+k,by);c.lineTo(140+k,760);c.bezierCurveTo(140+k,560+k*.4,380,420+k*.6,540,300+k);
 c.bezierCurveTo(700,420+k*.6,940-k,560+k*.4,940-k,760);c.lineTo(940-k,by);}
function gold(a){return 'rgba(211,183,122,'+a+')'}
function star(c,x,y,r,rot){c.beginPath();for(let q=0;q<2;q++){for(let i=0;i<4;i++){const a=rot+q*Math.PI/4+i*Math.PI/2;const px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;i?c.lineTo(px,py):c.moveTo(px,py)}c.closePath()}}
function drawGeometry(t,e){
 let g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0b2f28');g.addColorStop(1,'#123F35');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 const S=240,off=(t*7)%S;ctx.lineWidth=2.2;
 for(let j=-1;j<9;j++)for(let i=-1;i<6;i++){const x=i*S+off*0.0+(j%2?S/2:0)+off*.5,y=j*S*.9-off*.3;
  const d=Math.hypot(x-540,y-800);const a=clamp((d-250)/700,0,1)*.34+.05;
  ctx.strokeStyle=gold(a);star(ctx,x,y,S*.46,t*0.02);ctx.stroke();
  ctx.strokeStyle=gold(a*.55);ctx.beginPath();ctx.arc(x,y,S*.2,0,7);ctx.stroke();}
 let r=ctx.createRadialGradient(540,800,60,540,800,640);r.addColorStop(0,'rgba(9,36,30,0.88)');r.addColorStop(.7,'rgba(9,36,30,0.7)');r.addColorStop(1,'rgba(9,36,30,0)');ctx.fillStyle=r;ctx.fillRect(0,0,W,H);
 let l=ctx.createRadialGradient(540,820,10,540,820,520);l.addColorStop(0,gold(.10+.26*e));l.addColorStop(1,gold(0));ctx.fillStyle=l;ctx.fillRect(0,0,W,H);
 ctx.lineWidth=5;ctx.strokeStyle=gold(.85);archPath(ctx,0);ctx.stroke();ctx.lineWidth=2;ctx.strokeStyle=gold(.45);archPath(ctx,24);ctx.stroke();
}
function drawLight(t,e){
 let g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0a2a24');g.addColorStop(1,'#0f362e');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 for(let b=0;b<4;b++){const x=540+Math.sin(t*.25+b*1.7)*260,y=760+Math.cos(t*.2+b*2.3)*220,rad=420+b*60;
  let r=ctx.createRadialGradient(x,y,0,x,y,rad);r.addColorStop(0,gold(.05+.07*e));r.addColorStop(1,gold(0));ctx.fillStyle=r;ctx.fillRect(0,0,W,H);}
 let l=ctx.createRadialGradient(540,800,0,540,800,700);l.addColorStop(0,gold(.10+.34*e));l.addColorStop(.55,gold(.03+.07*e));l.addColorStop(1,gold(0));ctx.fillStyle=l;ctx.fillRect(0,0,W,H);
 for(let i=0;i<46;i++){const px=(rnd(i)*W+Math.sin(t*.3+i)*30)%W,py=((rnd(i+99)*H-t*(12+rnd(i+7)*20))%H+H)%H;ctx.fillStyle=gold(.10+.35*rnd(i+5)*(.5+e));ctx.beginPath();ctx.arc(px,py,1.2+rnd(i+3)*2.4,0,7);ctx.fill();}
 ctx.lineWidth=2.4;ctx.strokeStyle=gold(.55);archPath(ctx,0);ctx.stroke();
 let v=ctx.createRadialGradient(540,H/2,500,540,H/2,1250);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.45)');ctx.fillStyle=v;ctx.fillRect(0,0,W,H);
}
function drawNiche(t,e){
 ctx.fillStyle='#071f1a';ctx.fillRect(0,0,W,H);
 const cam=1+0.03*(t/P.total);
 // lattice (mashrabiya) in the outer wall
 ctx.save();ctx.lineWidth=1.6;
 for(let i=-2;i<14;i++)for(let j=-2;j<22;j++){const x=i*110+(j%2?55:0),y=j*95;ctx.strokeStyle=gold(.07);ctx.beginPath();ctx.moveTo(x,y-45);ctx.lineTo(x+55,y);ctx.lineTo(x,y+45);ctx.lineTo(x-55,y);ctx.closePath();ctx.stroke();}
 ctx.restore();
 const N=5;
 for(let k=0;k<N;k++){
  const s=(1-k*0.055)*cam;ctx.save();ctx.translate(540,1280);ctx.scale(s,s);ctx.translate(-540,-1280);
  const shade=Math.round(14+k*5);const lit=k/(N-1);
  const g=ctx.createLinearGradient(0,300,0,1280);g.addColorStop(0,'rgb('+(10+k*6)+','+(46+k*11)+','+(40+k*10)+')');g.addColorStop(1,'rgb('+(8+k*4)+','+(34+k*8)+','+(30+k*7)+')');
  ctx.fillStyle=g;archPath(ctx,0);ctx.fill();
  ctx.lineWidth=(5-k*.4)/s;ctx.strokeStyle=gold(.9-k*.1);archPath(ctx,0);ctx.stroke();
  ctx.restore();}
 // inner glow, driven by the recitation
 let l=ctx.createRadialGradient(540,760,0,540,760,620);l.addColorStop(0,gold(.10+.40*e));l.addColorStop(.5,gold(.03+.12*e));l.addColorStop(1,gold(0));ctx.fillStyle=l;ctx.fillRect(0,0,W,H);
 // floor light
 let f=ctx.createLinearGradient(0,1280,0,H);f.addColorStop(0,'rgba(0,0,0,.0)');f.addColorStop(1,'rgba(0,0,0,.6)');ctx.fillStyle=f;ctx.fillRect(0,1280,W,H-1280);
 let v=ctx.createRadialGradient(540,H/2,420,540,H/2,1250);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.5)');ctx.fillStyle=v;ctx.fillRect(0,0,W,H);
}
window.setWorld=w=>{WORLD=w;document.querySelectorAll('.v').forEach(d=>{d.style.fontSize=(parseFloat(d.dataset.fs)*(w==='niche'?0.82:1))+'px'});document.getElementById('ref').style.top=(w==='niche'?1040:470)+'px'};
window.setTime=t=>{
 const e=eAt(t);
 ({geometry:drawGeometry,light:drawLight,niche:drawNiche})[WORLD](t,e);
 let shown=null;
 P.timeline.forEach((s,i)=>{const el=document.getElementById('v'+i);
  const a=ease(clamp((t-(s.start-0.3))/0.45))*(1-ease(clamp((t-(s.end+0.15))/0.4)));
  el.style.opacity=a;el.style.transform='translateY('+((1-a)*14)+'px)';
  if(t>=s.start-0.3&&t<s.end+0.55)shown=s});
 const r=document.getElementById('ref');
 const bgA=ease(clamp(t/0.6));
 r.innerHTML=shown?'<span dir="ltr" style="unicode-bidi:isolate">'+AD(shown.key)+'</span>':'';r.style.opacity=shown?bgA:0;
 document.body.style.opacity=ease(clamp(t/0.5))*(1-ease(clamp((t-(P.total-0.5))/0.5)));
};
</script></body></html>`;
const page_html = path.join(work, "index.html");
writeFileSync(page_html, html);

// 4. render
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await page.goto("file://" + page_html);
await page.evaluate(() => document.fonts.ready);
for (const world of worlds) {
  await page.evaluate((w) => window.setWorld(w), world);
  // stills (mid first ayah, last ayah)
  for (const [name, t] of [
    ["a", timeline[0].start + 1.6],
    ["b", timeline[3].start + 2.6],
  ]) {
    await page.evaluate((x) => window.setTime(x), t);
    await page.screenshot({ path: path.join(out, `${world}-${name}.png`) });
  }
  const mp4 = path.join(out, `${world}.mp4`);
  const ff = spawn(
    "ffmpeg",
    [
      "-y",
      "-v",
      "error",
      "-f",
      "image2pipe",
      "-framerate",
      String(FPS),
      "-i",
      "-",
      "-i",
      mix,
      "-map",
      "0:v",
      "-map",
      "1:a",
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "18",
      "-pix_fmt",
      "yuv420p",
      "-profile:v",
      "high",
      "-x264-params",
      `keyint=${FPS * 2}:min-keyint=${FPS * 2}:scenecut=0`,
      "-r",
      String(FPS),
      "-c:a",
      "copy",
      "-t",
      String(total),
      "-movflags",
      "+faststart",
      mp4,
    ],
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  for (let i = 0; i < nF; i++) {
    await page.evaluate((x) => window.setTime(x), i / FPS);
    const buf = await page.screenshot({ type: "jpeg", quality: 93 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
  }
  ff.stdin.end();
  await new Promise((r) => ff.on("close", r));
  console.log("rendered", world, total.toFixed(2) + "s");
}
await browser.close();
// the test audio is not kept
for (const f of files) rmSync(f, { force: true });
rmSync(mix, { force: true });
