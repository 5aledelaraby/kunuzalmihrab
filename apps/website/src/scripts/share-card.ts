/**
 * Quick share of an ayah as a ready-made picture: a sheet with a live preview, a few modern
 * designs and sizes (post, square, story), and one tap to share it through the phone's share
 * sheet (or download it), copy the text or copy the link. The ayah is drawn in the Madani Mushaf's
 * own glyphs when the page has them; «كنوز المحراب» and the site's address are on every picture.
 */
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

type Theme = {
  id: string;
  ar: string;
  en: string;
  bg: [string, string];
  ink: string;
  accent: string;
  soft: string;
  pattern: "stars" | "dots" | "arcs" | "none";
};
const THEMES: Theme[] = [
  {
    id: "emerald",
    ar: "زمردي",
    en: "Emerald",
    bg: ["#0f3d30", "#08251c"],
    ink: "#f6ecd5",
    accent: "#e6c77d",
    soft: "rgba(230,199,125,0.10)",
    pattern: "stars",
  },
  {
    id: "dawn",
    ar: "فجر",
    en: "Dawn",
    bg: ["#fff4e8", "#f4d9c4"],
    ink: "#2b1d12",
    accent: "#b5652b",
    soft: "rgba(181,101,43,0.10)",
    pattern: "arcs",
  },
  {
    id: "night",
    ar: "ليل",
    en: "Night",
    bg: ["#121c3d", "#0a1027"],
    ink: "#eef1ff",
    accent: "#e3c27a",
    soft: "rgba(227,194,122,0.14)",
    pattern: "dots",
  },
  {
    id: "sage",
    ar: "ريحان",
    en: "Sage",
    bg: ["#eef4ec", "#d3e2cf"],
    ink: "#16301f",
    accent: "#2b7d5e",
    soft: "rgba(43,125,94,0.10)",
    pattern: "arcs",
  },
  {
    id: "plain",
    ar: "بسيط",
    en: "Plain",
    bg: ["#ffffff", "#f3f3f1"],
    ink: "#151515",
    accent: "#14808a",
    soft: "rgba(20,128,138,0.08)",
    pattern: "none",
  },
];
const SIZES = [
  { id: "post", ar: "منشور", en: "Post", w: 1080, h: 1350 },
  { id: "square", ar: "مربع", en: "Square", w: 1080, h: 1080 },
  { id: "story", ar: "ستوري", en: "Story", w: 1080, h: 1920 },
];
const KEY = "kunuz-share-card";

const ar = () => document.documentElement.lang === "ar";

function pattern(ctx: CanvasRenderingContext2D, t: Theme, W: number, H: number) {
  ctx.save();
  ctx.strokeStyle = t.soft;
  ctx.fillStyle = t.soft;
  ctx.lineWidth = 2;
  if (t.pattern === "stars")
    for (let y = 0; y < H + 140; y += 140)
      for (let x = (y / 140) % 2 ? 70 : 0; x < W + 140; x += 140)
        for (const r of [0, Math.PI / 4]) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(r);
          ctx.strokeRect(-24, -24, 48, 48);
          ctx.restore();
        }
  if (t.pattern === "dots")
    for (let y = 30; y < H; y += 46)
      for (let x = (y / 46) % 2 ? 23 : 0; x < W; x += 46) {
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
  if (t.pattern === "arcs")
    for (let i = 1; i <= 7; i++) {
      ctx.beginPath();
      ctx.arc(W, 0, i * 150, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, H, i * 150, 0, Math.PI * 2);
      ctx.stroke();
    }
  ctx.restore();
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

let markImg: Promise<HTMLImageElement | null> | null = null;
const mark = () =>
  (markImg ??= new Promise((ok) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = "/brand/mark.svg";
  }));

async function render(input: CardInput, t: Theme, size: (typeof SIZES)[number]): Promise<HTMLCanvasElement> {
  const { w: W, h: H } = size;
  const ui = getComputedStyle(document.body).fontFamily;
  await Promise.all(
    [...new Set(input.words.map((w) => w.font))].map((f) => document.fonts.load(`40px ${f}`).catch(() => [])),
  );
  await document.fonts.load(`700 40px ${ui}`).catch(() => []);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, W * 0.4, H);
  g.addColorStop(0, t.bg[0]);
  g.addColorStop(1, t.bg[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  pattern(ctx, t, W, H);

  // A soft card with a thin accent border.
  const m = 64;
  roundRect(ctx, m, m, W - 2 * m, H - 2 * m, 48);
  ctx.fillStyle = t.soft;
  ctx.fill();
  ctx.strokeStyle = t.accent;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.globalAlpha = 1;

  const logo = await mark();
  const top = m + 70;
  if (logo) ctx.drawImage(logo, W / 2 - 52, top, 104, 104);

  // The ayah: as large as fits.
  const area = { top: top + 160, bottom: H - m - 230, width: W - 2 * (m + 70) };
  let fs = H > 1500 ? 92 : 82;
  let lay = layout(ctx, input.words, fs, area.width);
  while (fs > 28 && lay.lines.length * fs * 1.8 > area.bottom - area.top) {
    fs -= 3;
    lay = layout(ctx, input.words, fs, area.width);
  }
  const lineH = fs * 1.8;
  let y = area.top + (area.bottom - area.top - lay.lines.length * lineH) / 2 + fs;
  ctx.fillStyle = t.ink;
  ctx.textBaseline = "alphabetic";
  for (const line of lay.lines) {
    let x = W / 2 + line.width / 2;
    for (const { w, width } of line.words) {
      ctx.font = `${fs}px ${w.font}`;
      ctx.fillText(w.text, x - width, y);
      x -= width + lay.space;
    }
    y += lineH;
  }

  // The reference in a pill, then the site.
  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.font = `700 40px ${ui}`;
  const rw = ctx.measureText(input.ref).width + 80;
  const ry = H - m - 190;
  roundRect(ctx, W / 2 - rw / 2, ry, rw, 76, 38);
  ctx.fillStyle = t.accent;
  ctx.globalAlpha = 0.16;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = t.accent;
  ctx.fillText(input.ref, W / 2, ry + 52);
  ctx.fillStyle = t.ink;
  ctx.globalAlpha = 0.7;
  ctx.font = `600 30px ${ui}`;
  ctx.fillText("كنوز المحراب · kunuzalmihrab.com", W / 2, H - m - 50);
  ctx.globalAlpha = 1;
  return canvas;
}

const toBlob = (c: HTMLCanvasElement) =>
  new Promise<Blob | null>((ok) => c.toBlob((b) => ok(b), "image/png"));

function saved(): { theme: string; size: string } {
  try {
    return { theme: "emerald", size: "post", ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return { theme: "emerald", size: "post" };
  }
}

/** Opens the share sheet for an ayah. */
export async function openShare(input: CardInput) {
  document.querySelector(".sc-sheet")?.remove();
  const A = ar();
  const choice = saved();
  const box = document.createElement("div");
  box.className = "sc-sheet";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", A ? "شارك الآية" : "Share the ayah");
  box.innerHTML = `<div class="sc-panel">
    <div class="sc-head"><strong></strong><button type="button" class="btn btn-icon sc-x">✕</button></div>
    <div class="sc-preview"><img alt=""><span class="sc-wait"></span></div>
    <div class="sc-row sc-themes"></div>
    <div class="sc-row sc-sizes"></div>
    <div class="sc-actions">
      <button type="button" class="btn btn-primary sc-share"></button>
      <button type="button" class="btn sc-dl"></button>
      <button type="button" class="btn sc-text"></button>
      <button type="button" class="btn sc-link"></button>
    </div>
  </div>`;
  const $ = <T extends HTMLElement>(s: string) => box.querySelector<T>(s)!;
  $("strong").textContent = input.ref;
  $(".sc-share").textContent = A ? "↗ شارك الصورة" : "↗ Share image";
  $(".sc-dl").textContent = A ? "⬇ تحميل" : "⬇ Download";
  $(".sc-text").textContent = A ? "انسخ النص" : "Copy text";
  $(".sc-link").textContent = A ? "انسخ الرابط" : "Copy link";
  const img = $<HTMLImageElement>("img");
  const wait = $(".sc-wait");
  let canvas: HTMLCanvasElement | null = null;
  let token = 0;
  const chip = (row: HTMLElement, id: string, label: string, on: boolean, swatch?: Theme) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "sc-chip";
    b.dataset.v = id;
    b.setAttribute("aria-pressed", String(on));
    if (swatch) {
      const s = document.createElement("i");
      s.style.background = `linear-gradient(135deg, ${swatch.bg[0]}, ${swatch.bg[1]})`;
      s.style.borderColor = swatch.accent;
      b.append(s);
    }
    b.append(label);
    row.append(b);
  };
  for (const t of THEMES) chip($(".sc-themes"), t.id, A ? t.ar : t.en, t.id === choice.theme, t);
  for (const s of SIZES) chip($(".sc-sizes"), s.id, A ? s.ar : s.en, s.id === choice.size);

  async function draw() {
    const my = ++token;
    wait.textContent = A ? "يجهّز التصميم…" : "Preparing…";
    const t = THEMES.find((x) => x.id === choice.theme) ?? THEMES[0]!;
    const s = SIZES.find((x) => x.id === choice.size) ?? SIZES[0]!;
    const c = await render(input, t, s);
    if (my !== token) return;
    canvas = c;
    img.src = c.toDataURL("image/jpeg", 0.82);
    img.style.aspectRatio = `${s.w} / ${s.h}`;
    wait.textContent = "";
  }
  box.addEventListener("click", async (e) => {
    const el = e.target as HTMLElement;
    if (el === box || el.closest(".sc-x")) return box.remove();
    const c = el.closest<HTMLButtonElement>(".sc-chip");
    if (c) {
      const row = c.parentElement!;
      row.querySelectorAll(".sc-chip").forEach((x) => x.setAttribute("aria-pressed", String(x === c)));
      if (row.classList.contains("sc-themes")) choice.theme = c.dataset.v!;
      else choice.size = c.dataset.v!;
      try {
        localStorage.setItem(KEY, JSON.stringify(choice));
      } catch {
        // for this visit only
      }
      return void draw();
    }
    const name = `kunuz-${input.key.replace(":", "-")}.png`;
    const done = (b: HTMLElement, text: string) => {
      const old = b.textContent;
      b.textContent = text;
      setTimeout(() => (b.textContent = old), 1600);
    };
    if (el.closest(".sc-share") || el.closest(".sc-dl")) {
      if (!canvas) return;
      const blob = await toBlob(canvas);
      if (!blob) return;
      const file = new File([blob], name, { type: "image/png" });
      if (el.closest(".sc-share") && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], text: `${input.ref}\n${location.origin}` });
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
    const [s, n] = input.key.split(":");
    const url = `${location.origin}/${A ? "ar" : "en"}/quran/${s}/${n}`;
    if (el.closest(".sc-text")) {
      await navigator.clipboard?.writeText(`${input.plain}\n[${input.ref}]\n${url}`).catch(() => undefined);
      return done(el, A ? "✓ نُسخ" : "✓ Copied");
    }
    if (el.closest(".sc-link")) {
      await navigator.clipboard?.writeText(url).catch(() => undefined);
      return done(el, A ? "✓ نُسخ" : "✓ Copied");
    }
  });
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape") box.remove();
    },
    { once: true },
  );
  document.body.append(box);
  await draw();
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
  return ar() ? `سورة ${x?.ar ?? s} — الآية ${a.toLocaleString("ar-EG")}` : `Surah ${x?.en ?? s} — ayah ${a}`;
}
