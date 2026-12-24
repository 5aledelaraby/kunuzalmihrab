/**
 * Quick share of an ayah: one ready-made picture in the site's template (the ayah inside a lit
 * mihrab with palm and wheat, after the owner's «كنوز المحراب» poster), shared in one tap through
 * the phone's share sheet (or downloaded), plus a video with the recitation (the media studio)
 * and «copy the text». The ayah is drawn in the Madani Mushaf's own glyphs when the page has them.
 */
import { ayahPath } from "../lib/ayah-link";
import { ui, uiNumber } from "../lib/ui-text";

export interface CardWord {
  text: string;
  font: string;
}
export interface CardInput {
  key: string;
  words: CardWord[];
  /** «سورة الحديد — الآية ٢٠». */
  ref: string;
  /** The ayah in plain Unicode, for «copy the text». */
  plain: string;
}

const lang = () => document.documentElement.lang || "ar";
const ar = () => lang() === "ar";
const W = 1080;
const H = 1350;
const GOLD = "#e6c77d";
const CREAM = "#f7eedb";

function img(src: string): Promise<HTMLImageElement | null> {
  return new Promise((ok) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => ok(null);
    i.src = src;
  });
}
let art: Promise<(HTMLImageElement | null)[]> | null = null;
const loadArt = () =>
  (art ??= Promise.all(["/brand/share-palm.png", "/brand/share-wheat.png", "/brand/mark.svg"].map(img)));

/** The mihrab's outline: straight sides and a pointed arch, `d` pixels inside the outer line. */
function archPath(ctx: CanvasRenderingContext2D, d: number) {
  const l = 96 + d;
  const r = W - 96 - d;
  const bottom = 1060 - d;
  const spring = 440 + d * 0.3;
  const apex = 130 + d * 1.25;
  ctx.beginPath();
  ctx.moveTo(l, bottom);
  ctx.lineTo(l, spring);
  ctx.bezierCurveTo(l, 262 + d * 0.6, W / 2 - 150 + d * 0.4, 210 + d, W / 2, apex);
  ctx.bezierCurveTo(W / 2 + 150 - d * 0.4, 210 + d, r, 262 + d * 0.6, r, spring);
  ctx.lineTo(r, bottom);
  ctx.closePath();
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.save();
  ctx.translate(x, y);
  for (const a of [0, Math.PI / 4]) {
    ctx.save();
    ctx.rotate(a);
    ctx.strokeRect(-r, -r, 2 * r, 2 * r);
    ctx.restore();
  }
  ctx.restore();
}

function layout(ctx: CanvasRenderingContext2D, words: CardWord[], size: number, maxWidth: number) {
  const space = size * 0.26;
  type Line = { words: { w: CardWord; width: number }[]; width: number };
  const lines: Line[] = [];
  let cur: Line = { words: [], width: 0 };
  for (const w of words) {
    ctx.font = `${size}px ${w.font}`;
    const width = ctx.measureText(w.text).width;
    if (cur.words.length && cur.width + space + width > maxWidth) {
      lines.push(cur);
      cur = { words: [], width: 0 };
    }
    cur.width += (cur.words.length ? space : 0) + width;
    cur.words.push({ w, width });
  }
  if (cur.words.length) lines.push(cur);
  return { lines, space };
}

/** The site's one share template: an ayah inside a lit mihrab, palm and wheat, the brand below. */
async function render(input: CardInput): Promise<HTMLCanvasElement> {
  const uiFont = getComputedStyle(document.body).fontFamily;
  await Promise.all(
    [...new Set(input.words.map((w) => w.font))].map((f) => document.fonts.load(`40px ${f}`).catch(() => [])),
  );
  await Promise.all([
    document.fonts.load(`700 40px ${uiFont}`).catch(() => []),
    document.fonts.load(`80px "Amiri Quran"`).catch(() => []),
  ]);
  const [palm, wheat, logo] = await loadArt();
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // Deep emerald with a warm light from the lantern.
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#0c4335");
  g.addColorStop(1, "#05221b");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 300, 10, W / 2, 360, 620);
  glow.addColorStop(0, "rgba(255,214,140,0.28)");
  glow.addColorStop(1, "rgba(255,214,140,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(230,199,125,0.07)";
  ctx.lineWidth = 1.5;
  for (let y = 40; y < H; y += 120)
    for (let x = (y / 120) % 2 ? 60 : 0; x < W + 60; x += 120) star(ctx, x, y, 20);

  // The mihrab: a soft inner light and a double gold line.
  archPath(ctx, 0);
  ctx.fillStyle = "rgba(255,236,190,0.06)";
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 4;
  ctx.stroke();
  archPath(ctx, 18);
  ctx.strokeStyle = "rgba(230,199,125,0.55)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.strokeStyle = "rgba(230,199,125,0.7)";
  ctx.lineWidth = 1.6;
  star(ctx, W / 2, 92, 14);
  for (const x of [60, W - 60]) star(ctx, x, 440, 10);

  // The lantern, hanging from the arch.
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2, 150);
  ctx.lineTo(W / 2, 196);
  ctx.stroke();
  const lg = ctx.createRadialGradient(W / 2, 236, 4, W / 2, 236, 120);
  lg.addColorStop(0, "rgba(255,226,160,0.75)");
  lg.addColorStop(1, "rgba(255,226,160,0)");
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.arc(W / 2, 236, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(W / 2 - 16, 206);
  ctx.lineTo(W / 2 + 16, 206);
  ctx.lineTo(W / 2 + 26, 222);
  ctx.lineTo(W / 2 - 26, 222);
  ctx.closePath();
  ctx.fillStyle = GOLD;
  ctx.fill();
  roundRect(ctx, W / 2 - 22, 224, 44, 52, 10);
  ctx.fillStyle = "rgba(255,232,170,0.95)";
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W / 2 - 14, 280);
  ctx.lineTo(W / 2 + 14, 280);
  ctx.lineTo(W / 2, 296);
  ctx.closePath();
  ctx.fillStyle = GOLD;
  ctx.fill();

  // Palm and wheat at the foot of the mihrab.
  ctx.globalAlpha = 0.85;
  if (palm) ctx.drawImage(palm, 40, 1088 - 360, (palm.width / palm.height) * 360, 360);
  if (wheat) {
    const ww = (wheat.width / wheat.height) * 360;
    ctx.drawImage(wheat, W - 40 - ww, 1088 - 360, ww, 360);
  }
  ctx.globalAlpha = 1;

  // The ayah: as large as fits inside the mihrab.
  const area = { top: 330, bottom: 860, width: 760 };
  let fs = 96;
  let lay = layout(ctx, input.words, fs, area.width);
  while (fs > 26 && lay.lines.length * fs * 1.8 > area.bottom - area.top) {
    fs -= 2;
    lay = layout(ctx, input.words, fs, area.width);
  }
  const lineH = fs * 1.8;
  let y = area.top + (area.bottom - area.top - lay.lines.length * lineH) / 2 + fs;
  ctx.fillStyle = CREAM;
  ctx.textBaseline = "alphabetic";
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 8;
  for (const line of lay.lines) {
    let x = W / 2 + line.width / 2;
    for (const { w, width } of line.words) {
      ctx.font = `${fs}px ${w.font}`;
      ctx.fillText(w.text, x - width, y);
      x -= width + lay.space;
    }
    y += lineH;
  }
  ctx.shadowBlur = 0;

  // The reference in a gold pill.
  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.font = `700 36px ${uiFont}`;
  const rw = ctx.measureText(input.ref).width + 70;
  roundRect(ctx, W / 2 - rw / 2, 930, rw, 68, 34);
  ctx.fillStyle = "rgba(230,199,125,0.16)";
  ctx.fill();
  ctx.strokeStyle = "rgba(230,199,125,0.6)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.fillText(input.ref, W / 2, 976);

  // The brand.
  if (logo) ctx.drawImage(logo, W / 2 - 34, 1104, 68, 68);
  ctx.fillStyle = GOLD;
  ctx.font = `76px "Amiri Quran", serif`;
  ctx.fillText("كنوز المحراب", W / 2, 1250);
  ctx.fillStyle = "rgba(247,238,219,0.72)";
  ctx.font = `600 28px ${uiFont}`;
  ctx.fillText("kunuzalmihrab.com", W / 2, 1302);
  return canvas;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const toBlob = (c: HTMLCanvasElement) =>
  new Promise<Blob | null>((ok) => c.toBlob((b) => ok(b), "image/png"));

/** Opens the share sheet for an ayah: the picture, ready to share, and a video with the recitation. */
export async function openShare(input: CardInput) {
  document.querySelector(".sc-sheet")?.remove();
  const before = document.activeElement as HTMLElement | null;
  const [s = "", n = ""] = input.key.split(":");
  const box = document.createElement("div");
  box.className = "sc-sheet";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  box.setAttribute("aria-label", ui("quran.shareImage"));
  box.innerHTML = `<div class="sc-panel">
    <div class="sc-head"><strong></strong><button type="button" class="btn btn-icon sc-x">✕</button></div>
    <div class="sc-preview"><img alt=""><span class="sc-wait"></span></div>
    <div class="sc-actions">
      <button type="button" class="btn btn-primary sc-share"></button>
      <a class="btn sc-video"></a>
      <button type="button" class="btn sc-dl"></button>
      <button type="button" class="btn sc-text"></button>
    </div>
  </div>`;
  const $ = <T extends HTMLElement>(q: string) => box.querySelector<T>(q)!;
  $("strong").textContent = input.ref;
  $(".sc-x").setAttribute("aria-label", ui("common.close"));
  $(".sc-share").textContent = `↗ ${ui("quran.shareImage")}`;
  const video = $<HTMLAnchorElement>(".sc-video");
  video.textContent = `🎬 ${ui("share.video")}`;
  video.href = `/${lang()}/media?s=${s}&a=${n}`;
  $(".sc-dl").textContent = `⬇ ${ui("share.download")}`;
  $(".sc-text").textContent = ui("share.copyText");
  const im = $<HTMLImageElement>("img");
  const wait = $(".sc-wait");
  wait.textContent = ui("share.preparing");
  let canvas: HTMLCanvasElement | null = null;
  const url = location.origin + ayahPath(s, n);
  const name = `kunuz-${input.key.replace(":", "-")}.png`;
  box.addEventListener("click", async (e) => {
    const el = e.target as HTMLElement;
    if (el === box || el.closest(".sc-x")) return close();
    if (el.closest(".sc-share") || el.closest(".sc-dl")) {
      if (!canvas) return;
      const blob = await toBlob(canvas);
      if (!blob) return;
      const file = new File([blob], name, { type: "image/png" });
      if (el.closest(".sc-share") && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], text: `${input.ref}\n${url}` });
          return;
        } catch (err) {
          if (err instanceof DOMException && err.name === "AbortError") return;
        }
      }
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = name;
      a.click();
      return;
    }
    if (el.closest(".sc-text")) {
      await navigator.clipboard?.writeText(`${input.plain}\n[${input.ref}]\n${url}`).catch(() => undefined);
      const old = el.textContent;
      el.textContent = `✓ ${ui("common.copied")}`;
      setTimeout(() => (el.textContent = old), 1600);
    }
  });
  // Escape closes the sheet, Tab stays inside it, and the focus goes back to where it was.
  const onKey = (e: KeyboardEvent) => {
    if (!box.isConnected) return document.removeEventListener("keydown", onKey);
    if (e.key === "Escape") return close();
    if (e.key !== "Tab") return;
    const stops = [...box.querySelectorAll<HTMLElement>("button, a[href]")];
    const end = e.shiftKey ? stops[0] : stops.at(-1);
    if (document.activeElement !== end && box.contains(document.activeElement)) return;
    e.preventDefault();
    (e.shiftKey ? stops.at(-1) : stops[0])?.focus();
  };
  function close() {
    box.remove();
    document.removeEventListener("keydown", onKey);
    before?.focus({ preventScroll: true });
  }
  document.addEventListener("keydown", onKey);
  document.body.append(box);
  $(".sc-share").focus({ preventScroll: true });
  canvas = await render(input);
  im.src = canvas.toDataURL("image/jpeg", 0.85);
  wait.textContent = "";
}

let names: Promise<{ n: number; ar: string; en: string }[]> | null = null;
/** «سورة الحديد — الآية ٢٠» for a key. */
export async function refOf(key: string) {
  names ??= fetch("/data/catalog.json")
    .then((r) => r.json() as Promise<{ surahs: { n: number; ar: string; en: string }[] }>)
    .then((d) => d.surahs)
    .catch(() => []);
  const [s, a] = key.split(":").map(Number) as [number, number];
  const x = (await names).find((y) => y.n === s);
  return ar()
    ? `سورة ${x?.ar ?? s} — الآية ${a.toLocaleString("ar-EG")}`
    : `${ui("quran.surah")} ${x?.en ?? s} — ${ui("quran.ayah")} ${uiNumber(a)}`;
}
