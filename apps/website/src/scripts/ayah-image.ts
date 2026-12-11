/**
 * Ayah as an image (like quran.com's media maker): a 1080×1350 picture for sharing — the ayah in the
 * Madani Mushaf font (QCF V2, as drawn on the page) or the Uthmani text, the surah and ayah number,
 * the logo and the site's address, on emerald and gold. Shared through the phone's share sheet
 * when it accepts images, otherwise shown with a download button.
 */
const W = 1080;
const H = 1350;
const GOLD = "#E6C77D";
const CREAM = "#F6ECD5";

interface Word {
  text: string;
  font: string; // CSS family
}

function wordsOf(article: HTMLElement): Word[] {
  const t = article.querySelector<HTMLElement>('.ayah-text[data-script="uthmani"] .t');
  if (!t) return [];
  const spans = [...t.querySelectorAll<HTMLElement>("span.w, span.qend")];
  if (spans.length && spans[0]!.style.fontFamily)
    return spans.map((s) => ({ text: s.textContent ?? "", font: s.style.fontFamily }));
  const family = getComputedStyle(t).fontFamily;
  return (t.dataset.text ?? t.textContent ?? "")
    .trim()
    .split(/\s+/)
    .map((w) => ({ text: w, font: family }));
}

/** Lines of words (right to left) that fit the width at this size. */
function layout(ctx: CanvasRenderingContext2D, words: Word[], size: number, maxWidth: number) {
  const space = size * 0.28;
  type Line = { words: { w: Word; width: number }[]; width: number };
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

function frame(ctx: CanvasRenderingContext2D) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#0f3d30");
  g.addColorStop(1, "#0a291f");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Faint eight-point stars.
  ctx.strokeStyle = "rgba(230,199,125,0.08)";
  ctx.lineWidth = 1.5;
  for (let y = 0; y < H + 120; y += 120)
    for (let x = 0; x < W + 120; x += 120)
      for (const r of [0, Math.PI / 4]) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(r);
        ctx.strokeRect(-22, -22, 44, 44);
        ctx.restore();
      }
  // Gold frame.
  ctx.strokeStyle = "rgba(230,199,125,0.7)";
  ctx.lineWidth = 3;
  ctx.strokeRect(40, 40, W - 80, H - 80);
  ctx.strokeStyle = "rgba(230,199,125,0.35)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(56, 56, W - 112, H - 112);
}

function image(src: string): Promise<HTMLImageElement | null> {
  return new Promise((ok) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = src;
  });
}

async function render(article: HTMLElement): Promise<Blob | null> {
  const key = article.dataset.verse ?? "";
  const words = wordsOf(article);
  if (!words.length) return null;
  const ui = getComputedStyle(document.body).fontFamily;
  await Promise.all(
    [...new Set(words.map((w) => w.font))].map((f) => document.fonts.load(`40px ${f}`).catch(() => [])),
  );
  await document.fonts.load(`700 40px ${ui}`).catch(() => []);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  frame(ctx);

  const mark = await image("/brand/mark.svg");
  if (mark) ctx.drawImage(mark, W / 2 - 70, 110, 140, 140);

  // The ayah: the largest size that fits in the text area.
  const area = { top: 300, bottom: H - 300, width: W - 2 * 120 };
  let size = 84;
  let lay = layout(ctx, words, size, area.width);
  while (size > 30 && lay.lines.length * size * 1.75 > area.bottom - area.top) {
    size -= 4;
    lay = layout(ctx, words, size, area.width);
  }
  const lineH = size * 1.75;
  let y = area.top + (area.bottom - area.top - lay.lines.length * lineH) / 2 + size;
  ctx.fillStyle = CREAM;
  ctx.textBaseline = "alphabetic";
  for (const line of lay.lines) {
    let x = W / 2 + line.width / 2; // right edge; Arabic runs right to left
    for (const { w, width } of line.words) {
      ctx.font = `${size}px ${w.font}`;
      ctx.fillText(w.text, x - width, y);
      x -= width + lay.space;
    }
    y += lineH;
  }

  // Surah and ayah, then the site.
  const ref = article.querySelector<HTMLButtonElement>("[data-copy-ref]")?.dataset.copyRef ?? key;
  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.fillStyle = GOLD;
  ctx.font = `700 44px ${ui}`;
  const [name, n] = ref
    .replace(/^\[|\]$/g, "")
    .split(":")
    .map((x) => x.trim());
  const ar = document.documentElement.lang === "ar";
  ctx.fillText(n ? (ar ? `سورة ${name} — الآية ${n}` : `Surah ${name} — ayah ${n}`) : ref, W / 2, H - 205);
  ctx.fillStyle = "rgba(246,236,213,0.75)";
  ctx.font = `500 30px ${ui}`;
  ctx.fillText("كنوز المحراب · kunuzalmihrab.com", W / 2, H - 120);
  return new Promise((ok) => canvas.toBlob((b) => ok(b), "image/png"));
}

/** A data: address (the page's security rules allow data: images, not blob:). */
const dataUrl = (blob: Blob) =>
  new Promise<string>((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => fail(r.error);
    r.readAsDataURL(blob);
  });

async function preview(blob: Blob, name: string) {
  const url = await dataUrl(blob);
  const ar = document.documentElement.lang === "ar";
  const box = document.createElement("div");
  box.className = "img-preview";
  box.setAttribute("role", "dialog");
  box.innerHTML = `<div class="img-card"><img alt=""><div class="img-actions"><a class="btn btn-primary" download></a><button type="button" class="btn"></button></div></div>`;
  box.querySelector("img")!.src = url;
  const dl = box.querySelector("a")!;
  dl.href = url;
  dl.download = name;
  dl.textContent = ar ? "تحميل الصورة" : "Download image";
  const close = box.querySelector("button")!;
  close.textContent = ar ? "إغلاق" : "Close";
  const done = () => box.remove();
  close.addEventListener("click", done);
  box.addEventListener("click", (e) => {
    if (e.target === box) done();
  });
  document.body.append(box);
}

document.addEventListener("click", async (e) => {
  const b = (e.target as Element | null)?.closest<HTMLButtonElement>("[data-ayah-image]");
  if (!b) return;
  const article = b.closest<HTMLElement>("[data-verse]");
  const more = b.closest<HTMLDetailsElement>("details");
  if (more) more.open = false;
  if (!article) return;
  b.disabled = true;
  const blob = await render(article).catch(() => null);
  b.disabled = false;
  if (!blob) return;
  const name = `ayah-${(article.dataset.verse ?? "").replace(":", "-")}.png`;
  const file = new File([blob], name, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
    }
  }
  await preview(blob, name);
});
