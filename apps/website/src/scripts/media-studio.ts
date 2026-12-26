/**
 * Ayah video and image maker (pages/[locale]/media.astro). Draws on a canvas: a moving background
 * made by the site, the ayahs in the Madani Mushaf font (QCF V2) with the word being recited
 * coloured, an optional translation, and a fixed brand band (logo, «كنوز المحراب», site address)
 * that is always part of every frame (owner request 2026-12-11). The video is recorded in the
 * browser (MediaRecorder) from the canvas and the recitation audio; nothing is uploaded.
 */
import { loadCatalog, type CatalogRecitation } from "../lib/catalog";
import { textOfHtml, withoutElements } from "../lib/html-text";
import { surahVerses } from "../lib/qcom";
import { chapterVerses, pageFont, type QVerse } from "../lib/qcf";
import { reciterField } from "./reciter-field";

type Data = {
  locale: string;
  t: Record<string, string>;
  surahs: { n: number; name: string; count: number; ar: string }[];
};
type Timed = { ayah: number; start: number; end: number; words?: [number, number, number][] };
type Word = { text: string; font: string; pos: number };
type Ayah = { n: number; words: Word[]; translation: string };

/** The page language's own translation (Quran Foundation ids), as in scripts/qcom-reader.ts. */
const TRANSLATIONS: [number, string][] = [
  [20, "English — Saheeh International"],
  [31, "Français — Hamidullah"],
  [83, "Español — Sheikh Isa García"],
  [33, "Indonesia — Kemenag"],
  [77, "Türkçe — Diyanet"],
  [54, "اردو — جوناگڑھی"],
  [161, "বাংলা — Taisirul Quran"],
  [29, "فارسی — حسین تاجی"],
  [39, "Melayu — Basmeih"],
  [79, "Русский — Абу Адель"],
  [56, "中文 — 马坚"],
  [43, "Português — Samir El-Hayek"],
  [153, "Italiano — Hamza Piccardo"],
  [144, "Nederlands — Sofian Siregar"],
  [89, "Shqip — Sherif Ahmeti"],
  [51, "ไทย — King Fahad Complex"],
  [793, "Kiswahili — Rwwad"],
  [220, "Tiếng Việt — Rowwad"],
];
const LOCALE_DEFAULT: Record<string, number> = {
  en: 20,
  fr: 31,
  es: 83,
  id: 33,
  tr: 77,
  ur: 54,
  bn: 161,
  fa: 29,
  ms: 39,
  ru: 79,
  zh: 56,
  pt: 43,
  it: 153,
  nl: 144,
  sq: 89,
  th: 51,
  sw: 793,
  vi: 220,
};

const SIZES = { portrait: [720, 1280], square: [1080, 1080], landscape: [1280, 720] } as const;
type Orient = keyof typeof SIZES;
const DEFAULTS = {
  orient: "portrait" as Orient,
  bg: "mihrab",
  quran: 5,
  trans: 3,
  ref: true,
  hl: true,
  color: "#FFFFFF",
  box: 40,
  border: 0,
};

async function init(D: Data) {
  const ar = D.locale === "ar";
  const $ = <T extends Element>(s: string) => document.querySelector<T>(s)!;
  const canvas = $<HTMLCanvasElement>("[data-canvas]");
  const ctx = canvas.getContext("2d")!;
  const status = $<HTMLElement>("[data-status]");
  const sel = {
    surah: $<HTMLSelectElement>("[data-surah]"),
    from: $<HTMLSelectElement>("[data-from]"),
    to: $<HTMLSelectElement>("[data-to]"),
    reciter: $<HTMLSelectElement>("[data-reciter]"),
    translation: $<HTMLSelectElement>("[data-translation]"),
  };
  const opt = { ...DEFAULTS };
  const num = new Intl.NumberFormat(ar ? "ar-EG" : D.locale);
  // The logo for a dark picture, and the one for a light picture.
  const marks = ["/brand/mark-dark.svg", "/brand/mark.svg"].map((src) => Object.assign(new Image(), { src }));
  const ui = getComputedStyle(document.body).fontFamily;

  // ---- choices --------------------------------------------------------------------------------
  for (const [id, label] of TRANSLATIONS) sel.translation.add(new Option(label, String(id)));
  sel.translation.value = String(LOCALE_DEFAULT[D.locale] ?? 0);

  const fillAyahs = () => {
    const s = D.surahs[Number(sel.surah.value) - 1]!;
    for (const box of [sel.from, sel.to]) {
      box.length = 0;
      for (let i = 1; i <= s.count; i++) box.add(new Option(num.format(i), String(i)));
    }
    sel.from.value = "1";
    sel.to.value = String(Math.min(s.count, 3));
  };
  // Start from the ayah in the address (?s=2&a=255), else Al-Fatihah.
  const q = new URLSearchParams(location.search);
  const inRange = (v: string | null, max: number) => {
    const n = Number(v);
    return Number.isInteger(n) && n >= 1 && n <= max ? n : null;
  };
  const askedSurah = inRange(q.get("s"), D.surahs.length);
  sel.surah.value = String(askedSurah ?? 1);
  fillAyahs();
  const askedAyah = askedSurah && inRange(q.get("a"), D.surahs[askedSurah - 1]!.count);
  if (askedAyah) sel.from.value = sel.to.value = String(askedAyah);
  sel.surah.addEventListener("change", () => {
    fillAyahs();
    void prepare();
  });
  sel.from.addEventListener("change", () => {
    if (Number(sel.to.value) < Number(sel.from.value)) sel.to.value = sel.from.value;
    if (Number(sel.to.value) - Number(sel.from.value) > 19)
      sel.to.value = String(Number(sel.from.value) + 19);
    void prepare();
  });
  sel.to.addEventListener("change", () => {
    if (Number(sel.to.value) < Number(sel.from.value)) sel.from.value = sel.to.value;
    if (Number(sel.to.value) - Number(sel.from.value) > 19)
      sel.from.value = String(Number(sel.to.value) - 19);
    void prepare();
  });
  sel.reciter.addEventListener("change", () => void prepare());
  sel.translation.addEventListener("change", () => void prepare());

  // Reciters with ayah timing (needed to show each ayah while it is recited).
  let recs: CatalogRecitation[] = [];
  try {
    const [cat, reads] = await Promise.all([
      loadCatalog(),
      fetch("/audio-timing/reads.json").then((r) => r.json() as Promise<{ recitations: number[] }>),
    ]);
    const ok = new Set(reads.recitations);
    recs = cat.recitations.filter((r) => ok.has(r.id));
    recs.sort((a, b) => Number(b.id >= 900000) - Number(a.id >= 900000));
    for (const r of recs) {
      const name = ar ? r.reciterAr : (r.reciterEn ?? r.reciterAr);
      const style = ar ? r.nameAr : (r.nameEn ?? r.nameAr);
      sel.reciter.add(new Option(style ? `${name} — ${style}` : name, String(r.id)));
    }
    sel.reciter.value = String(recs.find((r) => r.id === 900007)?.id ?? recs[0]?.id ?? "");
    await reciterField(sel.reciter, (r) => ok.has(r.id));
  } catch {
    status.textContent = D.t.failed ?? "";
  }

  // Tabs.
  document.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((b) => {
    b.onclick = () => {
      document
        .querySelectorAll("[data-tab]")
        .forEach((x) => x.setAttribute("aria-selected", String(x === b)));
      document
        .querySelectorAll<HTMLElement>("[data-pane]")
        .forEach((p) => (p.hidden = p.dataset.pane !== b.dataset.tab));
    };
  });
  // Chip groups.
  const pressGroup = (group: string, v: string) =>
    document
      .querySelectorAll<HTMLElement>(`[data-group="${group}"] [data-v]`)
      .forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === v)));
  document.querySelectorAll<HTMLElement>("[data-group]").forEach((g) => {
    g.addEventListener("click", (e) => {
      const b = (e.target as Element).closest<HTMLElement>("[data-v]");
      if (!b) return;
      const v = b.dataset.v!;
      const name = g.dataset.group!;
      pressGroup(name, v);
      if (name === "orient") {
        opt.orient = v as Orient;
        resize();
      } else if (name === "bg") {
        // A light background reads better with dark text, and the other way round.
        opt.bg = v;
        const light = v === "sand";
        if (light !== (opt.color === "#1A1612")) {
          opt.color = light ? "#1A1612" : "#FFFFFF";
          pressGroup("color", opt.color);
        }
      } else if (name === "color") opt.color = v;
      else if (name === "ref") opt.ref = v === "1";
      else if (name === "hl") opt.hl = v === "1";
      draw(performance.now(), null);
    });
  });
  // Steppers.
  const outs = () => {
    $<HTMLOutputElement>("[data-out-quran]").value = num.format(opt.quran);
    $<HTMLOutputElement>("[data-out-trans]").value = num.format(opt.trans);
    $<HTMLOutputElement>("[data-out-box]").value = `${num.format(opt.box)}%`;
    $<HTMLOutputElement>("[data-out-border]").value = num.format(opt.border);
  };
  document.querySelectorAll<HTMLButtonElement>("[data-step]").forEach((b) => {
    b.onclick = () => {
      const [k, d] = b.dataset.step!.split(":") as ["quran" | "trans" | "box" | "border", string];
      const lim = { quran: [1, 10], trans: [1, 8], box: [0, 90], border: [0, 40] }[k];
      opt[k] = Math.min(lim[1]!, Math.max(lim[0]!, opt[k] + Number(d)));
      outs();
      draw(performance.now(), null);
    };
  });
  $<HTMLButtonElement>("[data-reset]").onclick = () => {
    Object.assign(opt, DEFAULTS);
    pressGroup("orient", opt.orient);
    pressGroup("bg", opt.bg);
    pressGroup("color", opt.color);
    pressGroup("ref", "1");
    pressGroup("hl", "1");
    outs();
    resize();
  };
  outs();

  // ---- the ayahs ------------------------------------------------------------------------------
  let ayahs: Ayah[] = [];
  let timing: Timed[] = [];
  let ready: Promise<void> = Promise.resolve();
  let asked = 0; // only the last choice counts, whichever answer comes last
  const surahNo = () => Number(sel.surah.value);

  function prepare() {
    const mine = ++asked;
    ready = (async () => {
      status.textContent = D.t.loading ?? "";
      const s = surahNo();
      const from = Number(sel.from.value);
      const to = Number(sel.to.value);
      const chunks = [...new Set([Math.ceil(from / 50), Math.ceil(to / 50)])];
      const tId = Number(sel.translation.value);
      const [verses, trans, tm] = await Promise.all([
        Promise.all(chunks.map((c) => chapterVerses(s, c))).then((x) => x.flat()),
        tId ? surahVerses(s, { translations: [tId] }).catch(() => []) : Promise.resolve([]),
        fetch(`/audio-timing/${sel.reciter.value}/${s}.json`)
          .then((r) => (r.ok ? (r.json() as Promise<{ ayahs: Timed[] }>) : { ayahs: [] }))
          .then((b) => b.ayahs)
          .catch(() => [] as Timed[]),
      ]);
      const pick = (v: QVerse) => {
        const n = Number(v.verse_key.split(":")[1]);
        return n >= from && n <= to;
      };
      const chosen = verses.filter(pick);
      await Promise.all([...new Set(chosen.flatMap((v) => v.words.map((w) => w.page_number)))].map(pageFont));
      if (mine !== asked) return;
      const tmap = new Map(trans.map((v) => [v.verse_key, v.translations?.[0]?.text ?? ""]));
      ayahs = chosen.map((v) => ({
        n: Number(v.verse_key.split(":")[1]),
        words: v.words.map((w) => ({ text: w.code_v2, font: `qcf-p${w.page_number}`, pos: w.position })),
        translation: textOfHtml(withoutElements(tmap.get(v.verse_key) ?? "", "sup")),
      }));
      timing = tm.filter((x) => x.ayah >= from && x.ayah <= to);
      status.textContent = "";
    })().catch(() => {
      if (mine === asked) status.textContent = D.t.failed ?? "";
    });
    return ready;
  }

  // ---- drawing --------------------------------------------------------------------------------
  function resize() {
    const [w, h] = SIZES[opt.orient];
    canvas.width = w;
    canvas.height = h;
    draw(performance.now(), null);
  }

  function lines(words: Word[], size: number, max: number) {
    const space = size * 0.28;
    const out: { words: { w: Word; width: number }[]; width: number }[] = [];
    let cur: (typeof out)[number] = { words: [], width: 0 };
    for (const w of words) {
      ctx.font = `${size}px ${w.font}`;
      const width = ctx.measureText(w.text).width;
      if (cur.words.length && cur.width + space + width > max) {
        out.push(cur);
        cur = { words: [], width: 0 };
      }
      cur.width += (cur.words.length ? space : 0) + width;
      cur.words.push({ w, width });
    }
    if (cur.words.length) out.push(cur);
    return { out, space };
  }

  function wrapText(text: string, font: string, max: number) {
    ctx.font = font;
    const out: string[] = [];
    let cur = "";
    for (const word of text.split(/\s+/)) {
      const next = cur ? `${cur} ${word}` : word;
      if (cur && ctx.measureText(next).width > max) {
        out.push(cur);
        cur = word;
      } else cur = next;
    }
    if (cur) out.push(cur);
    return out;
  }

  /** One frame: background, brand band, the ayah (with the recited word) and its translation. */
  function draw(now: number, at: { ayah: number; word: number } | null) {
    const W = canvas.width;
    const H = canvas.height;
    background(ctx, opt.bg, W, H, now / 1000);
    const u = Math.min(W, H) / 720; // scale unit
    if (opt.border) {
      ctx.strokeStyle = "rgba(230,199,125,0.85)";
      ctx.lineWidth = opt.border * u;
      ctx.strokeRect((opt.border * u) / 2, (opt.border * u) / 2, W - opt.border * u, H - opt.border * u);
    }
    const band = brand(W, H, u);
    const a = (at ? ayahs.find((x) => x.n === at.ayah) : undefined) ?? ayahs[0];
    if (!a) return;
    const pad = 48 * u + opt.border * u;
    const top = band.top + 20 * u;
    const bottom = H - band.bottom - 20 * u;
    const maxW = W - 2 * pad - 40 * u;
    const tSize = (10 + opt.trans * 4) * u;
    const tFont = `500 ${tSize}px ${ui}`;
    const tLines = a.translation ? wrapText(a.translation, tFont, maxW) : [];
    const refH = opt.ref ? 46 * u : 0;
    let size = (24 + opt.quran * 8) * u;
    let lay = lines(a.words, size, maxW);
    const height = () =>
      lay.out.length * size * 1.7 + (tLines.length ? 24 * u + tLines.length * tSize * 1.45 : 0) + refH;
    while (size > 18 * u && height() > bottom - top - 40 * u) {
      size -= 2 * u;
      lay = lines(a.words, size, maxW);
    }
    const total = height();
    let y = top + (bottom - top - total) / 2;
    // Text background.
    if (opt.box > 0) {
      ctx.fillStyle =
        opt.color === "#1A1612" ? `rgba(255,255,255,${opt.box / 100})` : `rgba(0,0,0,${opt.box / 100})`;
      const r = 24 * u;
      const bx = pad;
      const by = y - 24 * u;
      const bw = W - 2 * pad;
      const bh = total + 48 * u;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, r);
      ctx.fill();
    }
    const lineH = size * 1.7;
    y += size * 1.25;
    for (const line of lay.out) {
      let x = W / 2 + line.width / 2;
      for (const { w, width } of line.words) {
        ctx.font = `${size}px ${w.font}`;
        const on = opt.hl && at && at.ayah === a.n && at.word === w.pos;
        ctx.fillStyle = on ? "#E6C77D" : opt.color;
        ctx.textAlign = "left";
        ctx.direction = "ltr";
        ctx.fillText(w.text, x - width, y);
        x -= width + lay.space;
      }
      y += lineH;
    }
    y -= lineH - size * 0.6;
    if (tLines.length) {
      y += 24 * u;
      ctx.font = tFont;
      ctx.fillStyle = opt.color;
      ctx.globalAlpha = 0.92;
      ctx.textAlign = "center";
      ctx.direction = /[\u0600-\u06ff]/.test(a.translation) ? "rtl" : "ltr";
      for (const l of tLines) {
        y += tSize * 1.45;
        ctx.fillText(l, W / 2, y - tSize * 0.3);
      }
      ctx.globalAlpha = 1;
    }
    if (opt.ref) {
      const s = D.surahs[surahNo() - 1]!;
      ctx.font = `700 ${22 * u}px ${ui}`;
      ctx.fillStyle = opt.bg === "sand" ? "#6B5730" : "#E6C77D";
      ctx.textAlign = "center";
      ctx.direction = ar ? "rtl" : "ltr";
      const ref = ar ? `سورة ${s.ar} — الآية ${num.format(a.n)}` : `${s.name} ${s.n}:${a.n}`;
      ctx.fillText(ref, W / 2, y + 40 * u);
    }
  }

  /** The fixed brand band: logo, «كنوز المحراب» and the site address, on every frame. */
  function brand(W: number, H: number, u: number) {
    const light = opt.bg === "sand";
    const shade = light ? "rgba(255,255,255," : "rgba(0,0,0,";
    const topH = 118 * u;
    const g = ctx.createLinearGradient(0, 0, 0, topH);
    g.addColorStop(0, `${shade}0.45)`);
    g.addColorStop(1, `${shade}0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, topH);
    const m = 60 * u;
    ctx.font = `700 ${36 * u}px Amiri, ${ui}`;
    ctx.direction = "rtl";
    ctx.textAlign = "center";
    const name = "كنوز المحراب";
    const nw = ctx.measureText(name).width;
    const cx = W / 2;
    const mark = marks[opt.color === "#1A1612" ? 1 : 0]!;
    if (mark.complete && mark.naturalWidth) ctx.drawImage(mark, cx + nw / 2 + 10 * u, 28 * u, m, m);
    ctx.fillStyle = light ? "#6B5730" : "#E6C77D";
    ctx.fillText(name, cx - m / 2 + 4 * u, 66 * u);
    const botH = 96 * u;
    const g2 = ctx.createLinearGradient(0, H - botH, 0, H);
    g2.addColorStop(0, `${shade}0)`);
    g2.addColorStop(1, `${shade}0.45)`);
    ctx.fillStyle = g2;
    ctx.fillRect(0, H - botH, W, botH);
    ctx.font = `700 ${30 * u}px ${ui}`;
    ctx.direction = "ltr";
    ctx.fillStyle = light ? "#3F2D0C" : "rgba(255,255,255,0.9)";
    ctx.fillText("kunuzalmihrab.com", W / 2, H - 34 * u);
    return { top: topH, bottom: botH };
  }

  // ---- playing and recording ------------------------------------------------------------------
  let run = 0;
  /** The tap being served. Another tap, a stop or leaving the page ends it: what it started must not go on. */
  let session = 0;
  let gone = false;
  let audio: HTMLAudioElement | null = null;
  let audioCtx: AudioContext | null = null;
  const idle = () => {
    if (gone) return;
    const id = ++run;
    const tick = (now: number) => {
      if (id !== run || !canvas.isConnected) return;
      draw(now, null);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  const rec = () => recs.find((r) => String(r.id) === sel.reciter.value);
  const audioUrl = () => {
    const r = rec();
    if (!r) return null;
    const base = r.server.endsWith("/") ? r.server : `${r.server}/`;
    return `${base.replace(/^https:\/\/kunuzalmihrab\.com/, "")}${String(surahNo()).padStart(3, "0")}.mp3`;
  };

  /**
   * Called at the very start of a tap (before anything is awaited): iPhone lets a page start sound
   * only from a tap, so the audio element and the audio context are created and started here, and
   * played for real once the ayahs and timings are ready. Returns the session it began.
   */
  function unlock(record: boolean): number {
    stop();
    const a = new Audio();
    a.crossOrigin = "anonymous";
    a.preload = "auto";
    const url = audioUrl();
    if (url) {
      a.src = url;
      // Paused again at once, unless the real playback has started meanwhile.
      void a
        .play()
        .then(() => {
          if (a.dataset.live !== "1") a.pause();
        })
        .catch(() => undefined);
    }
    audio = a;
    if (record) {
      audioCtx = new AudioContext();
      void audioCtx.resume().catch(() => undefined);
    }
    return session;
  }

  /** Plays the chosen ayahs; with record=true also records them. Resolves with the video, if any. */
  async function play(record: boolean, mine: number): Promise<Blob | null> {
    const over = () => mine !== session;
    await ready;
    if (over()) return null;
    const url = audioUrl();
    const sound = audio;
    if (!url || !timing.length || !ayahs.length || !sound) {
      status.textContent = D.t.failed ?? "";
      return null;
    }
    const id = ++run;
    const start = timing[0]!.start / 1000;
    const end = timing[timing.length - 1]!.end / 1000;
    if (!sound.src.endsWith(url.replace(/^\//, ""))) sound.src = url;
    let recorder: MediaRecorder | null = null;
    const parts: Blob[] = [];
    if (record) {
      audioCtx ??= new AudioContext();
      const src = audioCtx.createMediaElementSource(sound);
      const dest = audioCtx.createMediaStreamDestination();
      src.connect(dest);
      src.connect(audioCtx.destination);
      const stream = canvas.captureStream(30);
      for (const tr of dest.stream.getAudioTracks()) stream.addTrack(tr);
      const type = [
        "video/mp4;codecs=avc1,mp4a",
        "video/mp4",
        "video/webm;codecs=vp9,opus",
        "video/webm",
      ].find((t) => MediaRecorder.isTypeSupported(t));
      recorder = new MediaRecorder(stream, {
        ...(type ? { mimeType: type } : {}),
        videoBitsPerSecond: 4_000_000,
      });
      recorder.ondataavailable = (e) => e.data.size && parts.push(e.data);
    }
    if (sound.readyState < 1)
      await new Promise<void>((ok, fail) => {
        sound.addEventListener("loadedmetadata", () => ok(), { once: true });
        sound.addEventListener("error", () => fail(new Error("audio")), { once: true });
      });
    if (over()) return null;
    sound.pause();
    sound.currentTime = start;
    await new Promise((ok) => sound.addEventListener("seeked", ok, { once: true }));
    if (over()) return null;
    sound.dataset.live = "1";
    await audioCtx?.resume();
    if (over()) return null;
    recorder?.start(1000);
    await sound.play();
    if (record) status.textContent = D.t.recording ?? "";
    return new Promise((done) => {
      const finish = () => {
        sound.pause();
        if (!recorder) {
          done(null);
          return;
        }
        recorder.onstop = () => done(new Blob(parts, { type: recorder!.mimeType || "video/webm" }));
        recorder.stop();
      };
      const tick = (now: number) => {
        if (id !== run || over()) return finish();
        const ms = sound.currentTime * 1000;
        if (sound.currentTime >= end || sound.ended) {
          draw(now, null);
          return finish();
        }
        const cur = timing.find((x) => ms >= x.start && ms < x.end) ?? timing[0]!;
        const w = cur.words?.find((x) => ms >= x[1] && ms < x[2])?.[0] ?? 0;
        draw(now, { ayah: cur.ayah, word: w });
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  function stop() {
    session++;
    run++;
    audio?.pause();
    audio = null;
    void audioCtx?.close().catch(() => undefined);
    audioCtx = null;
  }

  const previewBtn = $<HTMLButtonElement>("[data-preview]");
  const previewLabel = previewBtn.textContent ?? "";
  previewBtn.onclick = async () => {
    if (audio) {
      stop();
      previewBtn.textContent = previewLabel;
      idle();
      return;
    }
    const mine = unlock(false);
    previewBtn.textContent = `■ ${D.t.stop}`;
    await play(false, mine).catch(() => {
      if (mine === session) status.textContent = D.t.failed ?? "";
    });
    if (mine !== session) return; // stopped, or started again, since
    previewBtn.textContent = previewLabel;
    stop();
    idle();
  };

  const canRecord = typeof MediaRecorder !== "undefined" && "captureStream" in canvas;
  const videoBtn = $<HTMLButtonElement>("[data-video]");
  if (!canRecord) {
    videoBtn.disabled = true;
    status.textContent = D.t.noVideo ?? "";
  }
  const name = () => `kunuzalmihrab-${surahNo()}-${sel.from.value}-${sel.to.value}`;
  videoBtn.onclick = async () => {
    const mine = unlock(true);
    videoBtn.disabled = true;
    previewBtn.disabled = true;
    $<HTMLElement>("[data-result]").hidden = true;
    const blob = await play(true, mine).catch(() => null);
    if (gone) return;
    stop();
    idle();
    videoBtn.disabled = false;
    previewBtn.disabled = false;
    status.textContent = blob ? "" : (D.t.failed ?? "");
    if (!blob) return;
    const ext = blob.type.includes("mp4") ? "mp4" : "webm";
    const url = URL.createObjectURL(blob);
    const out = $<HTMLVideoElement>("[data-out]");
    out.src = url;
    const save = $<HTMLAnchorElement>("[data-save]");
    save.href = url;
    save.download = `${name()}.${ext}`;
    const file = new File([blob], `${name()}.${ext}`, { type: blob.type });
    const share = $<HTMLButtonElement>("[data-share]");
    share.hidden = !navigator.canShare?.({ files: [file] });
    share.onclick = () => void navigator.share({ files: [file] }).catch(() => undefined);
    $<HTMLElement>("[data-result]").hidden = false;
    $<HTMLElement>("[data-result]").scrollIntoView({ behavior: "smooth", block: "center" });
  };

  $<HTMLButtonElement>("[data-image]").onclick = async () => {
    await ready;
    draw(performance.now(), null);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
    if (!blob) return;
    const file = new File([blob], `${name()}.png`, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${name()}.png`;
    a.click();
  };

  // Turning to another page: the preview falls silent, and nothing is drawn on a page that is gone.
  document.addEventListener(
    "astro:before-swap",
    () => {
      gone = true;
      stop();
    },
    { once: true },
  );

  resize();
  await prepare();
  idle();
}

// ---- backgrounds (drawn by the site; no outside pictures or videos) -----------------------------
const palmImg = typeof Image === "undefined" ? ({} as HTMLImageElement) : new Image();
const wheatImg = typeof Image === "undefined" ? ({} as HTMLImageElement) : new Image();
if (typeof Image !== "undefined") {
  palmImg.src = "/brand/share-palm.webp";
  wheatImg.src = "/brand/share-wheat.webp";
}
const rand = (i: number) => {
  const x = Math.sin(i * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

function background(ctx: CanvasRenderingContext2D, kind: string, W: number, H: number, t: number) {
  const lin = (stops: [number, string][], x0 = 0, y0 = 0, x1 = 0, y1 = H) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const [o, c] of stops) g.addColorStop(o, c);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };
  if (kind === "night") {
    lin([
      [0, "#070d24"],
      [0.6, "#13254d"],
      [1, "#24365f"],
    ]);
    for (let i = 0; i < 140; i++) {
      const x = rand(i) * W;
      const y = rand(i + 500) * H * 0.85;
      const a = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.6 + rand(i + 900)) + i));
      ctx.fillStyle = `rgba(255,255,240,${a})`;
      ctx.beginPath();
      ctx.arc(x, y, 0.6 + rand(i + 300) * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crescent.
    const r = Math.min(W, H) * 0.05;
    const cx = W * 0.84;
    const cy = H * 0.13;
    ctx.fillStyle = "#f6ecd5";
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.38, cy - r * 0.18, r * 0.9, 0, Math.PI * 2, true);
    ctx.fill("evenodd");
    // Hills.
    ctx.fillStyle = "#050914";
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 10) ctx.lineTo(x, H * 0.88 + Math.sin(x / (W * 0.18)) * H * 0.025);
    ctx.lineTo(W, H);
    ctx.fill();
  } else if (kind === "sunset") {
    lin([
      [0, "#2b1740"],
      [0.45, "#a8456a"],
      [0.75, "#f08a5d"],
      [1, "#f9c46b"],
    ]);
    const sy = H * 0.68 + Math.sin(t * 0.1) * H * 0.01;
    const g = ctx.createRadialGradient(W / 2, sy, 0, W / 2, sy, Math.min(W, H) * 0.35);
    g.addColorStop(0, "rgba(255,220,140,0.95)");
    g.addColorStop(0.25, "rgba(255,200,120,0.5)");
    g.addColorStop(1, "rgba(255,180,100,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    for (const [k, c] of [
      [0, "#4a1f3a"],
      [1, "#2a1124"],
    ] as const) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 10)
        ctx.lineTo(
          x,
          H * (0.8 + k * 0.08) + Math.sin(x / (W * (0.22 - k * 0.07)) + k * 2 + t * 0.05) * H * 0.03,
        );
      ctx.lineTo(W, H);
      ctx.fill();
    }
  } else if (kind === "mihrab") {
    // The site's share template (scripts/share-card.ts): a deep emerald night, a gold mihrab with a
    // lantern whose light breathes, and palm and wheat at its foot.
    lin([
      [0, "#0b6156"],
      [1, "#04332e"],
    ]);
    const u = Math.min(W, H);
    const flick = 0.85 + 0.15 * Math.sin(t * 2.1) * Math.sin(t * 3.3 + 1);
    const lx = W / 2;
    const ly = H * 0.17;
    const glow = ctx.createRadialGradient(lx, ly, 4, lx, ly + H * 0.05, u * 0.7);
    glow.addColorStop(0, `rgba(255,214,140,${0.3 * flick})`);
    glow.addColorStop(1, "rgba(255,214,140,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    // The arch.
    const l = W * 0.07;
    const r = W - l;
    const bottom = H * 0.86;
    const spring = H * 0.3;
    const apex = H * 0.075;
    const arch = (d: number) => {
      ctx.beginPath();
      ctx.moveTo(l + d, bottom - d);
      ctx.lineTo(l + d, spring + d * 0.3);
      ctx.bezierCurveTo(l + d, H * 0.18 + d, lx - W * 0.14, H * 0.13 + d, lx, apex + d * 1.25);
      ctx.bezierCurveTo(lx + W * 0.14, H * 0.13 + d, r - d, H * 0.18 + d, r - d, spring + d * 0.3);
      ctx.lineTo(r - d, bottom - d);
      ctx.closePath();
    };
    arch(0);
    ctx.fillStyle = "rgba(255,236,190,0.05)";
    ctx.fill();
    ctx.strokeStyle = "#e6c77d";
    ctx.lineWidth = Math.max(2, u * 0.004);
    ctx.stroke();
    arch(u * 0.017);
    ctx.strokeStyle = "rgba(230,199,125,0.5)";
    ctx.lineWidth = Math.max(1, u * 0.0016);
    ctx.stroke();
    // The lantern.
    const k = u / 1080;
    ctx.strokeStyle = "#e6c77d";
    ctx.lineWidth = 2 * k;
    ctx.beginPath();
    ctx.moveTo(lx, apex + 14 * k);
    ctx.lineTo(lx, ly - 30 * k);
    ctx.stroke();
    const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 110 * k);
    lg.addColorStop(0, `rgba(255,226,160,${0.75 * flick})`);
    lg.addColorStop(1, "rgba(255,226,160,0)");
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(lx, ly, 110 * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e6c77d";
    ctx.fillRect(lx - 18 * k, ly - 30 * k, 36 * k, 10 * k);
    ctx.fillStyle = `rgba(255,232,170,${0.9 * flick + 0.1})`;
    ctx.fillRect(lx - 20 * k, ly - 20 * k, 40 * k, 46 * k);
    ctx.strokeRect(lx - 20 * k, ly - 20 * k, 40 * k, 46 * k);
    ctx.fillStyle = "#e6c77d";
    ctx.beginPath();
    ctx.moveTo(lx - 12 * k, ly + 28 * k);
    ctx.lineTo(lx + 12 * k, ly + 28 * k);
    ctx.lineTo(lx, ly + 42 * k);
    ctx.fill();
    // Palm and wheat.
    const ph = H * 0.24;
    ctx.globalAlpha = 0.8;
    if (palmImg.complete && palmImg.naturalWidth)
      ctx.drawImage(
        palmImg,
        W * 0.01,
        bottom + H * 0.02 - ph,
        (palmImg.naturalWidth / palmImg.naturalHeight) * ph,
        ph,
      );
    if (wheatImg.complete && wheatImg.naturalWidth) {
      const ww = (wheatImg.naturalWidth / wheatImg.naturalHeight) * ph;
      ctx.drawImage(wheatImg, W * 0.99 - ww, bottom + H * 0.02 - ph, ww, ph);
    }
    ctx.globalAlpha = 1;
  } else if (kind === "emerald") {
    lin([
      [0, "#0f3d30"],
      [1, "#08241b"],
    ]);
    ctx.save();
    ctx.strokeStyle = "rgba(230,199,125,0.10)";
    ctx.lineWidth = 1.5;
    const step = Math.min(W, H) / 6;
    const off = (t * 6) % step;
    for (let y = -step; y < H + step; y += step)
      for (let x = -step; x < W + step; x += step)
        for (const r of [0, Math.PI / 4]) {
          ctx.save();
          ctx.translate(x + off, y + off);
          ctx.rotate(r + t * 0.05);
          ctx.strokeRect(-step * 0.18, -step * 0.18, step * 0.36, step * 0.36);
          ctx.restore();
        }
    ctx.restore();
  } else if (kind === "dawn") {
    lin([
      [0, "#8fa9d6"],
      [0.6, "#efc0cb"],
      [1, "#fbe3cf"],
    ]);
    for (let i = 0; i < 9; i++) {
      const w = W * (0.35 + rand(i) * 0.4);
      const x = ((rand(i + 40) * (W + w) + t * (8 + rand(i + 80) * 14)) % (W + w)) - w / 2;
      const y = H * (0.08 + rand(i + 120) * 0.6);
      const g = ctx.createRadialGradient(x, y, 0, x, y, w / 2);
      g.addColorStop(0, "rgba(255,255,255,0.55)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, y, w / 2, w / 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === "sea") {
    lin([
      [0, "#9fd6ea"],
      [0.5, "#5fa8cf"],
      [0.5, "#1f5f8c"],
      [1, "#08263f"],
    ]);
    for (let k = 0; k < 6; k++) {
      ctx.strokeStyle = `rgba(255,255,255,${0.12 + k * 0.03})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const base = H * (0.52 + k * 0.08);
      for (let x = 0; x <= W; x += 8) {
        const y = base + Math.sin(x / (40 + k * 18) + t * (0.8 + k * 0.2)) * (3 + k * 1.5);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (kind === "aurora") {
    lin([
      [0, "#020a14"],
      [1, "#0b1a2e"],
    ]);
    ctx.globalCompositeOperation = "lighter";
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 8) {
        const y = H * (0.3 + k * 0.08) + Math.sin(x / (W * 0.2) + t * 0.4 + k) * H * 0.06;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H * 0.9);
      ctx.lineTo(0, H * 0.9);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, H * 0.2, 0, H * 0.8);
      g.addColorStop(0, ["rgba(80,230,170,0.35)", "rgba(60,180,220,0.25)", "rgba(150,90,220,0.2)"][k]!);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.3 + 0.5 * rand(i + 7)})`;
      ctx.fillRect(rand(i) * W, rand(i + 99) * H * 0.5, 1.5, 1.5);
    }
  } else if (kind === "sand") {
    lin([
      [0, "#f6ecd5"],
      [1, "#e4cfa6"],
    ]);
    ctx.strokeStyle = "rgba(140,105,50,0.12)";
    ctx.lineWidth = 2;
    for (let k = 0; k < 8; k++) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 10) {
        const y = H * (0.55 + k * 0.06) + Math.sin(x / (W * 0.25) + k + t * 0.08) * H * 0.02;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
  }
}

// Started last, once every constant above is defined.
// Also on visits reached without a full reload (the site moves between pages in place).
function start() {
  const el = document.getElementById("studio-data");
  if (!el || el.dataset.ready) return;
  el.dataset.ready = "1";
  void init(JSON.parse(el.textContent ?? "{}") as Data);
}
start();
document.addEventListener("astro:page-load", start);
