/**
 * The memorization section (pages/[locale]/hifz.astro): احفظ، سمّع، راجع، تقدّمي، خطتي، للمعلّم.
 * Helpers: hifz/store.ts (students, spaced repetition, sessions, mistakes, goals, badges),
 * hifz/align.ts (comparing words), hifz/voice.ts (recording, speech to text), hifz/live-ui.ts and
 * hifz/session.ts (live recitation), hifz/card-ui.ts (one ayah at a time), hifz/tajweed.ts (an
 * ayah's tajweed rules), hifz/sound.ts (one sound at a time), hifz/db.ts (recordings kept on the
 * device), hifz/progress-ui.ts, hifz/plan-ui.ts, hifz/identify-ui.ts.
 * Audio is the chosen reciter's surah recording with ayah and word timings
 * (/audio-timing/{recitation}/{surah}.json); ayah texts are /data/surah/{n}.json (Uthmani).
 */
import { loadCatalog, type CatalogRecitation } from "../lib/catalog";
import { plainWord } from "./hifz/align";
import { earnedBadges, BADGES, type BadgeStats } from "./hifz/badges";
import { initCard } from "./hifz/card-ui";
import { getBlob, prune, putBlob } from "./hifz/db";
import { initIdentify } from "./hifz/identify-ui";
import { DEFAULT_ENGINE } from "./hifz/session";
import { initLive } from "./hifz/live-ui";
import { mushafWords, useGlyph } from "./hifz/mushaf-layout";
import { initQuiz } from "./hifz/quiz-ui";
import { initReveal } from "./hifz/reveal-ui";
import { differentWords, keyIndex, similarTo } from "./hifz/similar";
import { speechSupported } from "./hifz/recognition";
import { initPlan } from "./hifz/plan-ui";
import { initProgress } from "./hifz/progress-ui";
import { Awake, Turn } from "./hifz/sound";
import { Progress, byKey, dayNumber, type Mistake, type Range } from "./hifz/store";
import {
  button,
  el,
  arCount,
  selfRated,
  type Ctx,
  type Data,
  type Mode,
  type Panel,
  type Problem,
  type Saved,
  type SessionData,
} from "./hifz/ui";
import { voiceSupported } from "./hifz/voice";
import { tx } from "./hifz/tx";
import { reciterField } from "./reciter-field";

type Timed = { ayah: number; start: number; end: number; words?: [number, number, number][] };

const texts = new Map<number, Promise<string[]>>();
const textsOf = (s: number) => {
  if (!texts.has(s))
    texts.set(
      s,
      fetch(`/data/surah/${s}.json`)
        .then((r) => r.json() as Promise<{ a: number; t: string }[]>)
        .then((list) => list.sort((x, y) => x.a - y.a).map((x) => x.t.trim()))
        .catch((e) => {
          texts.delete(s);
          throw e;
        }),
    );
  return texts.get(s)!;
};
const timings = new Map<string, Promise<Timed[] | null>>();
const timingOf = (rid: string, s: number) => {
  const k = `${rid}/${s}`;
  if (!timings.has(k))
    timings.set(
      k,
      fetch(`/audio-timing/${rid}/${s}.json`)
        .then((r) => (r.ok ? (r.json() as Promise<{ ayahs: Timed[] }>) : null))
        .then((b) => b?.ayahs ?? null)
        .catch(() => {
          // The connection: asked for again at the next press.
          timings.delete(k);
          return null;
        }),
    );
  return timings.get(k)!;
};
const split = (key: string) => key.split(":").map(Number) as [number, number];

/**
 * The ayah's words for display: each word with any waqf sign that follows it; a sign before the
 * first word (۞, the start of a quarter) goes with that word.
 */
const displayWords = (text: string): string[] => {
  const out: string[] = [];
  let lead = "";
  for (const t of text.split(/\s+/).filter(Boolean)) {
    if (plainWord(t)) {
      out.push(lead ? `${lead} ${t}` : t);
      lead = "";
    } else if (out.length) out[out.length - 1] += ` ${t}`;
    else lead = lead ? `${lead} ${t}` : t;
  }
  return out;
};
const wordsOf = async (key: string) => {
  const [s, a] = split(key);
  return displayWords((await textsOf(s).catch(() => [] as string[]))[a - 1] ?? "");
};

function init(D: Data) {
  /** Aborted when the reader leaves the page: everything on the document or window ends with it. */
  const leaving = new AbortController();
  const bye = leaving.signal;
  const ar = D.locale === "ar";
  const T = D.t;
  const num = (n: number) => (ar ? n.toLocaleString("ar-EG") : String(n));
  const plural = new Intl.PluralRules("ar");
  /** «٣ آيات», «آيتان»; after «من» (genitive) «آيتين». */
  const ayahsAr = (n: number, after = false) => {
    if (n === 1) return "آية واحدة";
    if (n === 2) return after ? "آيتين" : "آيتان";
    return `${num(n)} ${plural.select(n) === "few" ? "آيات" : "آية"}`;
  };
  const ayahsTxt = (n: number) => (ar ? ayahsAr(n) : n === 1 ? tx("1 ayah") : tx("{0} ayahs", n));
  const inDays = (n: number) =>
    ar
      ? n <= 1
        ? "غدًا"
        : n === 2
          ? "بعد يومين"
          : `بعد ${num(n)} ${plural.select(n) === "few" ? "أيام" : "يومًا"}`
      : n <= 1
        ? tx("tomorrow")
        : tx("in {0} days", n);
  const secs = (s: number) =>
    ar ? `${s.toLocaleString("ar-EG", { maximumFractionDigits: 1 })} ث` : tx("{0} s", s.toFixed(1));
  const $ = <E extends Element = HTMLElement>(sel: string) => document.querySelector<E>(sel)!;
  const surahName = (s: number) => D.surahs[s - 1]?.name ?? String(s);
  const countOf = (s: number) => D.surahs[s - 1]?.count ?? 0;
  const P = new Progress(T.me ?? "أنا");
  const say = (text: string) => {
    const el = document.createElement("div");
    el.className = "site-toast";
    el.setAttribute("role", "status");
    el.textContent = text;
    document.body.append(el);
    setTimeout(() => el.remove(), 4000);
  };

  // ---------- keys, ranges and labels ----------
  const keysBetween = (s1: number, a1: number, s2: number, a2: number) => {
    const out: string[] = [];
    for (let s = s1; s <= s2; s++) {
      const from = s === s1 ? a1 : 1;
      const to = s === s2 ? a2 : countOf(s);
      for (let a = from; a <= to; a++) out.push(`${s}:${a}`);
    }
    return out;
  };
  const keysOfPage = (p: number) => {
    const r = D.pages[p - 1];
    return r ? keysBetween(r[0], r[1], r[2], r[3]) : [];
  };
  const pageOf = new Map<string, number>();
  const pageOfKey = (key: string) => {
    if (!pageOf.size) D.pages.forEach((_, i) => keysOfPage(i + 1).forEach((k) => pageOf.set(k, i + 1)));
    return pageOf.get(key) ?? 0;
  };
  const label = (keys: string[]): string => {
    if (!keys.length) return "";
    const [s1, a1] = split(keys[0]!);
    const [s2, a2] = split(keys[keys.length - 1]!);
    if (s1 === s2)
      return ar
        ? `سورة ${surahName(s1)}: ${a1 === a2 ? `الآية ${num(a1)}` : `الآيات ${num(a1)}–${num(a2)}`}`
        : a1 === a2
          ? tx("Surah {0}: ayah {1}", surahName(s1), a1)
          : tx("Surah {0}: ayahs {1}–{2}", surahName(s1), a1, a2);
    return `${surahName(s1)} ${num(a1)} – ${surahName(s2)} ${num(a2)}`;
  };

  // ---------- chips and tabs ----------
  const chip = (group: string) =>
    document.querySelector<HTMLElement>(`[data-group="${group}"] [aria-pressed="true"]`)?.dataset.v ?? "";
  const setChip = (group: string, v: string) =>
    document
      .querySelectorAll<HTMLElement>(`[data-group="${group}"] [data-v]`)
      .forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === v)));
  document.querySelectorAll<HTMLElement>("[data-group]").forEach((g) =>
    g.addEventListener("click", (e) => {
      const b = (e.target as Element).closest<HTMLElement>("[data-v]");
      if (!b) return;
      setChip(g.dataset.group!, b.dataset.v!);
      g.dispatchEvent(new CustomEvent("chip", { detail: b.dataset.v }));
    }),
  );
  // A group may appear in more than one place (the text's look, in both tabs): all stay in step.
  const onChip = (group: string, fn: () => void) =>
    document.querySelectorAll(`[data-group="${group}"]`).forEach((g) => g.addEventListener("chip", fn));

  const clock = (s: number) => {
    const t = Math.max(0, Math.floor(s));
    return `${num(Math.floor(t / 60))}:${num(t % 60).padStart(2, num(0))}`;
  };
  /** A date (and time) in the page's language; without a time, `ms` is a day (UTC midnight or noon). */
  const dateText = (ms: number, withTime = false) =>
    withTime
      ? new Date(ms).toLocaleString(ar ? "ar-EG" : tx("en-GB"), {
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        })
      : new Date(ms).toLocaleDateString(ar ? "ar-EG" : tx("en-GB"), {
          year: "numeric",
          month: "short",
          day: "numeric",
          timeZone: "UTC",
        });

  let tab = "learn";
  /** Going to another tab never loses anything: a recitation waits, paused, for the way back. */
  const showTab = (name: string) => {
    const from = tab;
    tab = name;
    document
      .querySelectorAll("[data-tab]")
      .forEach((x) => x.setAttribute("aria-selected", String((x as HTMLElement).dataset.tab === name)));
    document
      .querySelectorAll<HTMLElement>("[data-pane]")
      .forEach((p) => (p.hidden = p.dataset.pane !== name));
    $("[data-range]").hidden = name === "review" || name === "plan" || name === "progress";
    if (name !== from) {
      if (name !== "learn") stopLearn();
      turn.stop();
      identify?.cancel();
      if (from === "test" && shown) panels?.[shown].leave();
      if (name === "test" && shown) panels?.[shown].show();
    }
    if (name === "review") renderReview();
    if (name === "progress") progress?.render();
    if (name === "plan") plan?.render();
  };
  document
    .querySelectorAll<HTMLButtonElement>("[data-tab]")
    .forEach((b) => (b.onclick = () => showTab(b.dataset.tab!)));
  // The modules are made once the page's own parts are ready (see the end of init).
  let live: ReturnType<typeof initLive> | null = null;
  let card: ReturnType<typeof initCard> | null = null;
  let identify: ReturnType<typeof initIdentify> | null = null;
  /** The ways of reciting, and the one whose panel is on the page. */
  let panels: Record<Mode, Panel> | null = null;
  let shown: Mode | null = null;
  let progress: ReturnType<typeof initProgress> | null = null;
  let plan: ReturnType<typeof initPlan> | null = null;

  // ---------- the passage ----------
  const sel = {
    surah: $<HTMLSelectElement>("[data-surah]"),
    from: $<HTMLSelectElement>("[data-from]"),
    to: $<HTMLSelectElement>("[data-to]"),
    page: $<HTMLSelectElement>("[data-page]"),
    reciter: $<HTMLSelectElement>("[data-reciter]"),
  };
  sel.page.replaceChildren(
    ...D.pages.map((r, i) => new Option(`${num(i + 1)} — ${surahName(r[0])} ${num(r[1])}`, String(i + 1))),
  );
  const fillAyahs = (s: number, from = 1, to = Math.min(countOf(s), from + 6)) => {
    const n = countOf(s);
    for (const x of [sel.from, sel.to])
      x.replaceChildren(...Array.from({ length: n }, (_, i) => new Option(num(i + 1), String(i + 1))));
    sel.from.value = String(Math.min(Math.max(1, from), n));
    sel.to.value = String(Math.min(Math.max(to, from), n));
  };
  const range = (): Range => {
    const s = Number(sel.surah.value);
    const a = Number(sel.from.value);
    const b = Number(sel.to.value);
    return {
      kind: chip("rkind") === "page" ? "page" : "ayahs",
      s,
      from: Math.min(a, b),
      to: Math.max(a, b),
      p: Number(sel.page.value) || 1,
    };
  };
  const keysOfRange = (r: Range = range()) =>
    r.kind === "page" ? keysOfPage(r.p) : keysBetween(r.s, r.from, r.s, r.to);
  /** Ayahs chosen by the page itself (today's portion, the mistakes), instead of the selects. */
  let override: { keys: string[]; label: string } | null = null;
  const currentKeys = () => override?.keys ?? keysOfRange();
  const setOverride = (o: { keys: string[]; label: string } | null) => {
    override = o;
    $("[data-portion]").hidden = !o;
    $("[data-portion-text]").textContent = o ? o.label : "";
    void prepareLearn();
  };
  $<HTMLButtonElement>("[data-portion-clear]").onclick = () => setOverride(null);
  const showKind = () => {
    const k = chip("rkind");
    document.querySelectorAll<HTMLElement>("[data-rk]").forEach((x) => (x.hidden = x.dataset.rk !== k));
  };
  const applyRange = (r: Range) => {
    setChip("rkind", r.kind);
    showKind();
    sel.surah.value = String(r.s);
    fillAyahs(r.s, r.from, r.to);
    sel.page.value = String(r.p || 1);
  };
  const remember = () =>
    P.update((s) => {
      s.range = range();
      s.reciter = sel.reciter.value;
    });
  const rangeChanged = () => {
    override = null;
    $("[data-portion]").hidden = true;
    remember();
    void prepareLearn();
  };
  onChip("rkind", () => {
    showKind();
    rangeChanged();
  });
  sel.surah.addEventListener("change", () => {
    fillAyahs(Number(sel.surah.value));
    rangeChanged();
  });
  for (const x of [sel.from, sel.to])
    x.addEventListener("change", () => {
      if (Number(sel.to.value) < Number(sel.from.value)) sel.to.value = sel.from.value;
      rangeChanged();
    });
  sel.page.addEventListener("change", rangeChanged);
  sel.reciter.addEventListener("change", () => {
    remember();
    stopLearn();
  });
  applyRange(P.me.range ?? { kind: "ayahs", s: 1, from: 1, to: 7, p: 1 });

  // ---------- reciters (those with ayah timings) ----------
  let recs: CatalogRecitation[] = [];
  const loadReciters = () =>
    Promise.all([
      loadCatalog(),
      fetch("/audio-timing/reads.json").then((r) => r.json() as Promise<{ recitations: number[] }>),
    ])
      .then(([cat, reads]) => {
        const ok = new Set(reads.recitations);
        recs = cat.recitations.filter((r) => ok.has(r.id));
        recs.sort((a, b) => Number(b.id >= 900000) - Number(a.id >= 900000));
        for (const r of recs) {
          const name = ar ? r.reciterAr : (r.reciterEn ?? r.reciterAr);
          const style = ar ? r.nameAr : (r.nameEn ?? r.nameAr);
          sel.reciter.add(new Option(style ? `${name} — ${style}` : name, String(r.id)));
        }
        const want =
          P.me.reciter && recs.some((r) => String(r.id) === P.me.reciter) ? P.me.reciter : "900007";
        sel.reciter.value = recs.some((r) => String(r.id) === want) ? want : String(recs[0]?.id ?? "");
        return reciterField(sel.reciter, (r) => ok.has(r.id));
      })
      .catch((e) => console.warn("[kunuz-al-mihrab] reciters unavailable", e));
  let ready = loadReciters();
  const audioUrl = (s: number) => {
    const r = recs.find((x) => String(x.id) === sel.reciter.value);
    if (!r) return null;
    const base = r.server.endsWith("/") ? r.server : `${r.server}/`;
    return `${base.replace(/^https:\/\/kunuzalmihrab\.com/, "")}${String(s).padStart(3, "0")}.mp3`;
  };

  // One audio element for the reciter (iPhone allows later plays once a tap has started it), and
  // one for the reader's own recordings: a single sound at a time, never one over another.
  const turn = new Turn();
  const awake = new Awake();
  const audio = new Audio();
  audio.preload = "auto";
  const voicePlayer = new Audio();
  window.addEventListener(
    "kunuz:audio-time",
    (e) => turn.siteAt((e as CustomEvent<{ ms?: number } | null>).detail?.ms ?? null),
    { signal: bye },
  );
  // The search by voice in a list (voice-search.ts) needs silence and the microphone.
  window.addEventListener(
    "kunuz:voice",
    (e) => {
      const { stop } = (e as CustomEvent<{ stop: (() => void) | null }>).detail;
      if (stop) turn.take("search", stop);
      else turn.free("search");
    },
    { signal: bye },
  );
  document.addEventListener("visibilitychange", () => void awake.apply(), { signal: bye });

  // iPhone lets a page play sound only from a tap, and forgets the tap while something loads: the
  // first tap anywhere on the page opens both players for later.
  document.addEventListener(
    "click",
    () => {
      for (const x of [audio, voicePlayer]) if (!x.src) x.load();
    },
    { once: true, capture: true, signal: bye },
  );

  type Played = "playing" | "failed" | "replaced";
  /** The piece of a surah's recording that plays now. */
  let piece: { end: number; done(): void; cut(): void; tick?: (ms: number) => void } | null = null;
  /** Changes with every sound: a late start or end of the one before is dropped. */
  let soundId = 0;
  let raf = 0;
  const checkPiece = () => {
    if (!piece || audio.paused) return;
    const ms = audio.currentTime * 1000;
    piece.tick?.(ms);
    if (ms >= piece.end - 25) endPiece();
  };
  const endPiece = () => {
    const p = piece;
    piece = null;
    cancelAnimationFrame(raf);
    audio.pause();
    p?.done();
  };
  const tick = () => {
    checkPiece();
    if (piece && !audio.paused) raf = requestAnimationFrame(tick);
  };
  // With the screen off there are no animation frames: the recording's own clock stops it in time.
  audio.addEventListener("timeupdate", checkPiece);
  audio.addEventListener("pause", () => {
    if (!piece || !audio.paused) return;
    // The end of the file, or the phone paused it (a call, headphones unplugged).
    if (audio.ended) endPiece();
    else {
      const p = piece;
      piece = null;
      p.cut();
    }
  });

  // The connection was lost in the middle of a recording.
  audio.addEventListener("error", () => {
    const p = piece;
    piece = null;
    p?.cut();
  });

  /** Stops the sound that plays, whichever it is, and its button goes back to «play». */
  let onSoundEnd: (() => void) | null = null;
  const soundOver = () => {
    turn.free("sound");
    const f = onSoundEnd;
    onSoundEnd = null;
    f?.();
  };
  const stopSound = () => {
    soundId++;
    piece = null;
    cancelAnimationFrame(raf);
    audio.pause();
    voicePlayer.pause();
    soundOver();
  };

  /** Plays a piece of surah s's recording (an ayah, or one word of it). */
  async function playPiece(
    s: number,
    start: number,
    end: number,
    rate: number,
    done: () => void,
    cut: () => void,
    wordTick?: (ms: number) => void,
  ): Promise<Played> {
    const url = audioUrl(s);
    if (!url) return "failed";
    const id = ++soundId;
    piece = null;
    cancelAnimationFrame(raf);
    voicePlayer.pause();
    if (!audio.src.endsWith(url)) audio.src = url;
    audio.playbackRate = rate;
    const seek = () => {
      if (id === soundId) audio.currentTime = start / 1000;
    };
    if (audio.readyState >= 1) seek();
    else audio.addEventListener("loadedmetadata", seek, { once: true });
    try {
      await audio.play();
    } catch {
      // Another sound took its place, or it could not play.
      return id === soundId ? "failed" : "replaced";
    }
    if (id !== soundId) return "replaced";
    piece = { end, done, cut, ...(wordTick ? { tick: wordTick } : {}) };
    raf = requestAnimationFrame(tick);
    return "playing";
  }
  async function timed(key: string) {
    await ready;
    if (!recs.length) await (ready = loadReciters());
    const [s, a] = split(key);
    return (await timingOf(sel.reciter.value, s))?.find((x) => x.ayah === a) ?? null;
  }
  /** One sound asked for by a press (a word, an ayah, a recording): it takes the turn from any other. */
  async function sound(start: (id: number) => Promise<Played>): Promise<boolean> {
    const mine = onSoundEnd;
    turn.take("sound", stopSound);
    const id = ++soundId;
    const r = await start(id).catch((): Played => "failed");
    if (r === "failed" && onSoundEnd === mine) stopSound();
    return r !== "failed";
  }
  /** Plays part of an ayah, unless something else was asked for while its timing was loading. */
  const playPart = (key: string, part: (t: Timed) => [number, number] | null) =>
    sound(async (id) => {
      const t = await timed(key);
      if (id !== soundId) return "replaced";
      const p = t && part(t);
      return p ? playPiece(split(key)[0], p[0], p[1], 1, soundOver, soundOver) : "failed";
    });
  const playWord = (key: string, pos: number) =>
    playPart(key, (t) => {
      const w = t.words?.find((x) => x[0] === pos);
      return w ? [w[1], w[2] + 60] : null;
    });
  const playAyah = (key: string) => playPart(key, (t) => [t.start, t.end]);
  const playBlob = (blob: Blob) =>
    sound(async (id) => {
      audio.pause();
      const url = URL.createObjectURL(blob);
      const over = () => {
        URL.revokeObjectURL(url);
        if (id === soundId) soundOver();
      };
      voicePlayer.src = url;
      voicePlayer.onended = over;
      voicePlayer.onpause = over;
      try {
        await voicePlayer.play();
        return id === soundId ? "playing" : "replaced";
      } catch {
        URL.revokeObjectURL(url);
        return id === soundId ? "failed" : "replaced";
      }
    });
  /** A play button: pressed again it stops, and its sign says which of the two it will do. */
  const player = (b: HTMLButtonElement, play: () => Promise<boolean>) => {
    const text = b.textContent ?? "";
    const show = (on: boolean) => {
      b.setAttribute("aria-pressed", String(on));
      b.textContent = on ? text.replace(/^\S+/, "⏹") : text;
    };
    b.onclick = async () => {
      const on = b.getAttribute("aria-pressed") === "true";
      stopSound();
      if (on) return;
      show(true);
      onSoundEnd = () => show(false);
      if (!(await play())) show(false);
    };
  };

  // ---------- rendering words ----------
  const renderWords = (el: HTMLElement, words: string[], ayah: number, masked: (i: number) => boolean) => {
    el.replaceChildren();
    words.forEach((w, i) => {
      const s = document.createElement("span");
      s.className = "hz-w";
      s.dataset.i = String(i + 1);
      s.textContent = w;
      if (masked(i)) s.classList.add("is-masked");
      el.append(s, " ");
    });
    const end = document.createElement("span");
    end.className = "hz-end";
    end.textContent = `﴿${ayah.toLocaleString("ar-EG")}﴾`;
    el.append(end);
  };
  // ---------- احفظ: listen and repeat ----------
  const list = $<HTMLOListElement>("[data-learn-list]");
  const count = $("[data-count]");
  const playBtn = $<HTMLButtonElement>("[data-play]");
  let learnKeys: string[] = [];
  let learnWords: string[][] = [];
  let units: number[][] = [];
  let pos = { u: 0, k: 0, rep: 1, loop: 1 };
  let playing = false;
  let gapTimer = 0;
  let unitStarted = 0;
  const makeUnits = () => {
    units = [];
    if (chip("method") === "chain")
      learnKeys.forEach((_, i) => {
        units.push([i]);
        if (i > 0) units.push(Array.from({ length: i + 1 }, (_, j) => j));
      });
    else learnKeys.forEach((_, i) => units.push([i]));
  };
  let prepared = 0;
  /** Some of the text did not come (no connection): asked for again when it is back, or at a press. */
  let learnMissing = false;
  window.addEventListener("online", () => learnMissing && void prepareLearn(), { signal: bye });
  async function prepareLearn() {
    stopLearn();
    const token = ++prepared;
    const keys = currentKeys();
    const bySurah = new Map<number, string[]>();
    let missing = false;
    for (const s of new Set(keys.map((k) => split(k)[0])))
      bySurah.set(
        s,
        await textsOf(s).catch(() => {
          missing = true;
          return [] as string[];
        }),
      );
    if (token !== prepared) return;
    learnMissing = missing;
    learnKeys = keys;
    learnWords = learnKeys.map((k) => {
      const [s, a] = split(k);
      return displayWords(bySurah.get(s)?.[a - 1] ?? "");
    });
    makeUnits();
    pos = { u: 0, k: 0, rep: 1, loop: 1 };
    renderLearn();
    showCount();
    sync();
  }
  const ayahIndex = () => units[pos.u]?.[pos.k] ?? 0;
  function renderLearn() {
    const m = chip("show");
    const items: HTMLLIElement[] = [];
    let last = 0;
    learnKeys.forEach((key, i) => {
      const [s, a] = split(key);
      if (s !== last) {
        const sep = document.createElement("li");
        sep.className = "hz-sep";
        sep.textContent = ar ? `سورة ${surahName(s)}` : tx("Surah {0}", surahName(s));
        items.push(sep);
      }
      last = s;
      const li = document.createElement("li");
      li.dataset.i = String(i);
      renderWords(li, learnWords[i] ?? [], a, (w) => (m === "hide" ? true : m === "hint" ? w > 0 : false));
      li.onclick = () => {
        const u = units.findIndex((x) => x.length === 1 && x[0] === i);
        pos = { u: Math.max(0, u), k: 0, rep: 1, loop: pos.loop };
        if (playing) void step();
        else {
          mark();
          showCount();
        }
      };
      items.push(li);
    });
    list.replaceChildren(...items);
    mark();
    void learnGlyphs(prepared);
    void learnSimilar(prepared);
  }
  /** Ayahs that resemble each ayah of the list (المتشابهات), with the words that differ. */
  const ki = keyIndex(D.surahs.map((x) => x.count));
  async function learnSimilar(token: number) {
    const sims = await Promise.all(learnKeys.map((k) => similarTo(k, ki).catch(() => [] as string[])));
    if (token !== prepared) return;
    list.querySelectorAll<HTMLElement>("li[data-i]").forEach((li) => {
      const i = Number(li.dataset.i);
      const sim = sims[i] ?? [];
      if (!sim.length) return;
      const panel = el("div", "hz-sim");
      panel.hidden = true;
      panel.addEventListener("click", (e) => e.stopPropagation());
      const b = button(
        ar
          ? `≈ ${arCount(sim.length, num, ["آية متشابهة", "آيتان متشابهتان", "آيات متشابهة", "آية متشابهة"])}`
          : tx("≈ {0} similar", sim.length),
        "hz-sim-btn",
      );
      b.setAttribute("aria-expanded", "false");
      b.onclick = async (e) => {
        e.stopPropagation();
        const open = panel.hidden;
        panel.hidden = !open;
        b.setAttribute("aria-expanded", String(open));
        if (!open || panel.childElementCount) return;
        const base = learnWords[i] ?? [];
        for (const k of sim) {
          const ws = await wordsOf(k);
          const diff = differentWords(base, ws);
          const [s, a] = split(k);
          const item = el("div", "hz-sim-item");
          const link = el("a", "", ar ? `سورة ${surahName(s)}، الآية ${num(a)}` : `${surahName(s)} ${a}`);
          // The link is built from checked numbers, never from text read out of the page: a surah is
          // 1..114 and an ayah 1..286, so anything else leaves the link without a target.
          const surahNo = Number(s);
          const ayahNo = Number(a);
          if (
            Number.isInteger(surahNo) &&
            surahNo >= 1 &&
            surahNo <= 114 &&
            Number.isInteger(ayahNo) &&
            ayahNo >= 1 &&
            ayahNo <= 286
          ) {
            const locale = /^[a-z]{2}(-[A-Za-z]+)?$/.test(D.locale) ? D.locale : "ar";
            (link as HTMLAnchorElement).href = `/${encodeURIComponent(locale)}/quran/${surahNo}/${ayahNo}`;
          }
          const text = el("p", "hz-sim-text");
          text.lang = "ar";
          text.dir = "rtl";
          ws.forEach((w, j) => text.append(el("span", diff[j] ? "hz-diff" : "", w), " "));
          item.append(link, text);
          panel.append(item);
        }
        panel.prepend(
          el(
            "p",
            "muted small",
            ar
              ? "الكلمات الملوّنة هي ما يختلف عن هذه الآية."
              : tx("The coloured words are where it differs from this ayah."),
          ),
        );
      };
      li.append(" ", b, panel);
    });
  }
  /** The look of the Madani Mushaf in the list: each word in its page's drawing. */
  async function learnGlyphs(token: number) {
    if (chip("look") === "plain") return;
    const lay = await mushafWords(learnKeys, learnWords);
    if (!lay || token !== prepared) return;
    list.querySelectorAll<HTMLElement>("li[data-i]").forEach((li) => {
      const l = lay[Number(li.dataset.i)];
      if (!l?.glyphs) return;
      li.classList.add("hz-glyphs");
      li.querySelectorAll<HTMLElement>(".hz-w").forEach((w, k) => useGlyph(w, l.words[k]!));
      const e = li.querySelector<HTMLElement>(".hz-end");
      if (e && l.end) useGlyph(e, l.end);
    });
  }
  const mark = () => {
    const now = new Set(units[pos.u] ?? []);
    const cur = ayahIndex();
    list.querySelectorAll<HTMLElement>("li[data-i]").forEach((li) => {
      const i = Number(li.dataset.i);
      li.classList.toggle("is-now", playing ? i === cur : now.has(i));
    });
  };
  const showCount = () => {
    if (!learnKeys.length) {
      count.textContent = "";
      return;
    }
    const R = Number(chip("rep"));
    const Lp = Number(chip("loops"));
    const unit = units[pos.u] ?? [0];
    const keys = unit.map((i) => learnKeys[i]!);
    const what = keys.length > 1 ? `${label(keys)} (${ar ? "ربط" : tx("linked")})` : label(keys);
    count.textContent = ar
      ? `${what} — التكرار ${num(pos.rep)} من ${num(R)}${Lp !== 1 ? ` — الدورة ${num(pos.loop)}${Lp ? ` من ${num(Lp)}` : ""}` : ""}`
      : `${what} — repeat ${pos.rep} of ${R}${Lp !== 1 ? ` — round ${pos.loop}${Lp ? ` of ${Lp}` : ""}` : ""}`;
  };
  const wordTick = (ms: number, t: Timed) => {
    const li = list.querySelector<HTMLElement>(`li[data-i="${ayahIndex()}"]`);
    if (!li) return;
    const w = t.words?.find(([, s0, e0]) => ms >= s0 && ms < e0)?.[0];
    li.querySelectorAll<HTMLElement>(".hz-w").forEach((x) =>
      x.classList.toggle("is-word", Number(x.dataset.i) === w),
    );
  };
  /** Changes with every step and stop: what an earlier step was waiting for is dropped. */
  let stepId = 0;
  async function step() {
    if (!learnKeys.length) {
      stopLearn();
      return;
    }
    clearTimeout(gapTimer);
    const id = ++stepId;
    if (pos.k === 0) unitStarted = Date.now();
    mark();
    showCount();
    const i = ayahIndex();
    const li = list.querySelector<HTMLElement>(`li[data-i="${i}"]`);
    li?.scrollIntoView({ block: "center", behavior: "smooth" });
    const key = learnKeys[i]!;
    const t = await timed(key);
    if (id !== stepId || !playing) return;
    const played = !t
      ? "failed"
      : await playPiece(
          split(key)[0],
          t.start,
          t.end,
          Number(chip("speed")) || 1,
          () => {
            li?.querySelectorAll(".is-word").forEach((x) => x.classList.remove("is-word"));
            if (!playing || id !== stepId) return;
            const unit = units[pos.u] ?? [];
            if (pos.k + 1 < unit.length) {
              pos.k++;
              gapTimer = window.setTimeout(() => {
                gapTimer = 0;
                void step();
              }, 250);
              return;
            }
            const gap = Number(chip("gap"));
            if (gap)
              count.textContent = `${count.textContent} — ${ar ? "ردّد الآن" : tx("your turn: repeat it")}`;
            gapTimer = window.setTimeout(advance, gap ? (Date.now() - unitStarted) * gap : 300);
          },
          // The phone paused it: the button says so, and a press goes on from this ayah.
          stopLearn,
          (ms) => wordTick(ms, t),
        );
    if (played !== "failed" || id !== stepId || !playing) return;
    // Refused only because the screen is off: it goes on when the page is back.
    if (document.visibilityState === "hidden") return;
    stopLearn();
    count.textContent = ar
      ? "تعذّر تشغيل التلاوة؛ تحقّق من الاتصال أو جرّب قارئًا آخر."
      : tx("Could not play the recitation; check the connection or try another reciter.");
  }
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.visibilityState === "visible" && playing && audio.paused && !gapTimer) void step();
    },
    { signal: bye },
  );
  function advance() {
    gapTimer = 0;
    if (!playing) return;
    const R = Number(chip("rep"));
    const Lp = Number(chip("loops"));
    pos.k = 0;
    pos.rep++;
    if (pos.rep > R) {
      pos.rep = 1;
      pos.u++;
      if (pos.u >= units.length) {
        pos.loop++;
        pos.u = 0;
        if (Lp && pos.loop > Lp) {
          finishLearn();
          return;
        }
      }
    }
    void step();
  }
  function finishLearn() {
    stopLearn();
    pos = { u: 0, k: 0, rep: 1, loop: 1 };
    mark();
    P.update((s) => P.markDay(s));
    renderStats();
    count.textContent = ar
      ? "أتممت المقطع. سمّعه الآن لتثبّته."
      : tx("Passage finished. Recite it now to fix it in memory.");
    $("[data-test-now]").scrollIntoView({ block: "center", behavior: "smooth" });
  }
  function stopLearn() {
    clearTimeout(gapTimer);
    gapTimer = 0;
    stepId++;
    if (playing) {
      playing = false;
      soundId++;
      piece = null;
      cancelAnimationFrame(raf);
      audio.pause();
    }
    turn.free("learn");
    awake.set("learn", false);
    playBtn.textContent = "▶";
    playBtn.setAttribute("aria-label", T.play ?? "");
    mark();
  }
  const togglePlay = () => {
    if (playing) {
      stopLearn();
      return;
    }
    if (learnMissing) void prepareLearn();
    turn.take("learn", stopLearn);
    playing = true;
    awake.set("learn", true);
    playBtn.textContent = "⏸";
    playBtn.setAttribute("aria-label", T.pause ?? "");
    void step();
  };
  playBtn.onclick = togglePlay;
  const move = (d: number) => {
    if (!units.length) return;
    pos = { u: Math.min(units.length - 1, Math.max(0, pos.u + d)), k: 0, rep: 1, loop: pos.loop };
    if (playing) void step();
    else {
      mark();
      showCount();
    }
  };
  $<HTMLButtonElement>("[data-prev]").onclick = () => move(-1);
  $<HTMLButtonElement>("[data-next]").onclick = () => move(1);
  onChip("show", renderLearn);
  onChip("look", renderLearn);
  onChip("method", () => {
    stopLearn();
    makeUnits();
    pos = { u: 0, k: 0, rep: 1, loop: 1 };
    mark();
    showCount();
  });
  for (const g of ["rep", "loops"]) onChip(g, showCount);
  const onKey = (e: KeyboardEvent) => {
    if (tab !== "learn" || e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target as HTMLElement;
    if (t.closest("input,textarea,select,button,[contenteditable]")) return;
    const rtl = document.documentElement.dir === "rtl";
    if (e.key === " ") {
      e.preventDefault();
      togglePlay();
    } else if (e.key === "ArrowLeft") move(rtl ? 1 : -1);
    else if (e.key === "ArrowRight") move(rtl ? -1 : 1);
  };
  document.addEventListener("keydown", onKey, { signal: bye });
  $<HTMLButtonElement>("[data-test-now]").onclick = () => void startTest(currentKeys());

  // ---------- سمّع: test ----------
  const resultBox = $("[data-result]");
  const startBtn = $<HTMLButtonElement>("[data-start-test]");
  const canVoice = voiceSupported();
  const modeHelp: Record<string, string> = {
    live: T.helpLive ?? "",
    reveal: T.helpReveal ?? "",
    quiz: T.helpQuiz ?? "",
    voice: T.helpVoice ?? "",
    type: T.helpType ?? "",
  };
  /** Each option shows only with the ways of reciting it is for. */
  const showModeOptions = () => {
    const m = chip("tmode");
    const passage = m === "live" || m === "reveal";
    const show = (sel: string, on: boolean) =>
      document.querySelectorAll<HTMLElement>(sel).forEach((x) => (x.hidden = !on));
    $("[data-mode-help]").textContent = modeHelp[m] ?? "";
    show("[data-hide-opts]", passage);
    show("[data-hpct-opts]", passage && chip("hpat") === "random");
    show("[data-reveal-opts]", m === "reveal");
    show("[data-live-opts]", m === "live");
    show("[data-tajweed-opt]", !passage && m !== "quiz");
    show("[data-hint-opt]", m !== "quiz");
    const browser = chip("engine") === "browser";
    show("[data-engine-unsupported]", m === "live" && browser && !speechSupported());
  };
  for (const g of ["tmode", "hpat", "engine"]) onChip(g, showModeOptions);
  // Another way of reciting, chosen in the middle: the same passage goes on in it, and the one left
  // waits as it was.
  onChip("tmode", () => {
    const m = chip("tmode") as Mode;
    if (usable(m) === m && passage.length && MODES.some((x) => panels![x].holds)) void showMode(m);
    sync();
  });

  // «From a random place»: three ayahs from somewhere already memorized (or in the passage), as a
  // teacher asks a student to go on from wherever they say.
  $<HTMLButtonElement>("[data-random-test]").onclick = () => {
    const known = P.memorized();
    const pool = known.length >= 3 ? known : currentKeys();
    if (!pool.length) return;
    const start = pool[Math.floor(Math.random() * pool.length)]!;
    const [s, a] = split(start);
    void startTest(keysBetween(s, a, s, Math.min(countOf(s), a + 2)));
  };

  // The reciting options chosen last time are kept on this device.
  // v2: the instant engine became the default (2026-12-12).
  const OPTS_KEY = "kunuz-hifz-options-2";
  const optGroups = ["tmode", "hpat", "hpct", "hstyle", "hunit", "engine", "look"];
  const optChecks = ["hide-numbers", "strict", "hint-first", "auto-next"];
  /** The way of listening the reader chose; empty: the page's own (hifz/session.ts). */
  let engineChosen = "";
  setChip("engine", DEFAULT_ENGINE);
  try {
    const saved = JSON.parse(localStorage.getItem(OPTS_KEY) ?? "{}") as Record<string, string | boolean>;
    // «ai» was only ever kept after the reader pressed it.
    engineChosen = saved.engineChosen === true || saved.engine === "ai" ? String(saved.engine) : "";
    for (const g of optGroups) {
      const v = saved[g];
      if (g === "engine" && !engineChosen) continue;
      if (typeof v === "string" && document.querySelector(`[data-group="${g}"] [data-v="${v}"]`))
        setChip(g, v);
    }
    for (const k of optChecks)
      if (typeof saved[k] === "boolean") $<HTMLInputElement>(`[data-${k}]`).checked = saved[k] as boolean;
  } catch {
    // Nothing kept, or storage unavailable: the defaults stay.
  }
  // A link may ask for a way of reciting (the articles: /hifz?mode=reveal#test).
  const asked = new URLSearchParams(location.search).get("mode");
  if (asked && document.querySelector(`[data-group="tmode"] [data-v="${CSS.escape(asked)}"]`))
    setChip("tmode", asked);
  const keepOptions = () => {
    const o: Record<string, string | boolean> = {};
    for (const g of optGroups) o[g] = chip(g);
    for (const k of optChecks) o[k] = $<HTMLInputElement>(`[data-${k}]`).checked;
    // The page may have gone over to the other way by itself: only the reader's own choice is kept.
    o.engine = engineChosen;
    o.engineChosen = !!engineChosen;
    try {
      localStorage.setItem(OPTS_KEY, JSON.stringify(o));
    } catch {
      // Not kept; the page works the same.
    }
  };
  onChip("engine", () => (engineChosen = chip("engine")));
  for (const g of optGroups) onChip(g, keepOptions);
  for (const k of optChecks) $(`[data-${k}]`).addEventListener("change", keepOptions);
  /** The last result shown (for the report, the recordings and «again»). */
  let last: { data: SessionData; saved: Saved | null; from: Range | null } | null = null;

  // The passage being recited, shared by all the ways of reciting: each panel (hifz/ui.ts) holds it
  // as it was left, so any button can be pressed again or gone back to without losing anything.
  const MODES: Mode[] = ["live", "reveal", "voice", "type", "quiz"];
  let passage: string[] = [];
  const same = (a: string[], b: string[]) => a.length === b.length && a.every((k, i) => k === b[i]);
  const usable = (m: string): Mode => {
    if (m === "live" && !live?.supported) return canVoice ? "voice" : "reveal";
    if (m === "voice" && !canVoice) return "reveal";
    return (MODES as string[]).includes(m) ? (m as Mode) : "reveal";
  };

  const noConnection = () =>
    say(ar ? "تحقّق من اتصال الإنترنت ثم أعد المحاولة." : tx("Check your connection and try again."));
  /** The texts of these ayahs have come; after a lost connection they are asked for again. */
  const textsHere = (keys: string[]) =>
    Promise.all([...new Set(keys.map((k) => split(k)[0]))].map(textsOf)).then(
      () => true,
      () => false,
    );

  /** Shows one way of reciting this passage: as it was left, or from the beginning. */
  async function showMode(m: Mode) {
    if (!panels) return;
    for (const x of MODES) if (x !== m) panels[x].leave();
    shown = m;
    const p = panels[m];
    if (p.holds) p.show();
    else {
      resultBox.hidden = true;
      const keys = passage;
      const here = await textsHere(keys);
      // Another way, tab or passage was chosen while they came.
      if (shown !== m || passage !== keys || p.holds) return;
      if (here) await p.open(keys);
      else {
        shown = null;
        noConnection();
      }
    }
    sync();
  }

  /** Closes every way of reciting; what was recited goes to the history. */
  async function closeAll() {
    if (!panels) return;
    shown = null;
    passage = [];
    const done = MODES.map((m) => panels![m].take()).filter((d): d is SessionData => !!d);
    for (const d of done) await saveSession(d);
    if (done.length) say(T.savedBefore ?? "");
  }

  /** The start button and every «recite this»: opens the passage, or goes back to it as it was left. */
  async function startTest(keys: string[], mode?: string) {
    if (!keys.length || !panels) return;
    const m = usable(mode ?? chip("tmode"));
    setChip("tmode", m);
    showModeOptions();
    const back = same(keys, passage) && panels[m].holds;
    if (!same(keys, passage)) void closeAll();
    passage = keys;
    if (tab !== "test") showTab("test");
    identify?.cancel();
    resultBox.hidden = true;
    if (back) panels[m].go();
    await showMode(m);
    const box = document.querySelector<HTMLElement>(BOX[m]);
    if (shown === m && box && !box.hidden) box.scrollIntoView({ block: "start", behavior: "smooth" });
  }
  const BOX: Record<Mode, string> = {
    live: "[data-live]",
    reveal: "[data-reveal]",
    voice: "[data-test]",
    type: "[data-test]",
    quiz: "[data-quiz]",
  };

  /** The start button says whether it starts this passage or goes back to it. */
  function sync() {
    const here = !!panels?.[usable(chip("tmode"))].holds && same(passage, currentKeys());
    startBtn.textContent = (here ? T.backToIt : T.startTest) ?? "";
  }

  /** A recitation is over: saved, and its result shown. */
  async function finished(d: SessionData) {
    const saved = await saveSession(d);
    if (shown && shown !== d.mode && panels?.[shown].holds) {
      // The reader went on in another way of reciting while the last words were being checked.
      say(T.savedBefore ?? "");
    } else {
      const next = d.mode === "live" ? following(passage) : null;
      // Not when the reader has already gone elsewhere, or started again.
      const goes =
        !!next?.surah &&
        !!d.through &&
        tab === "test" &&
        !panels!.live.holds &&
        $<HTMLInputElement>("[data-auto-next]").checked;
      shown = null;
      showResult(d, saved, next?.r, goes);
      if (goes) await goOn(next!.r, d.through!.after);
    }
    sync();
  }

  /**
   * What comes after the passage chosen: the rest of its surah, as many ayahs at a time, then the
   * next surah. `surah`: a whole surah follows a whole surah.
   */
  function following(keys: string[]): { r: Range; surah: boolean } | null {
    const r = range();
    if (override || r.kind !== "ayahs" || !same(keys, currentKeys())) return null;
    const n = countOf(r.s);
    if (r.to < n)
      return { r: { ...r, from: r.to + 1, to: Math.min(n, r.to + 1 + r.to - r.from) }, surah: false };
    if (r.s >= D.surahs.length) return null;
    const count = countOf(r.s + 1);
    const whole = count <= WHOLE;
    return { r: { ...r, s: r.s + 1, from: 1, to: whole ? count : 7 }, surah: r.from === 1 && whole };
  }
  /** Longer surahs are not begun whole by themselves. */
  const WHOLE = 60;

  /** Goes on to these ayahs and listens at once; the last result stays under them. */
  async function goOn(r: Range, said: string[] = []) {
    void closeAll();
    $("[data-next-passage]").hidden = true;
    applyRange(r);
    setOverride(null);
    remember();
    setChip("tmode", "live");
    showModeOptions();
    const keys = (passage = currentKeys());
    shown = "live";
    const here = await textsHere(keys);
    if (shown !== "live" || passage !== keys || panels!.live.holds) return;
    if (!here) {
      shown = null;
      noConnection();
      return;
    }
    if (tab !== "test") showTab("test");
    identify?.cancel();
    await live!.next(keys, said);
    sync();
    if (shown === "live") $("[data-live]").scrollIntoView({ block: "start", behavior: "smooth" });
  }

  const modeName = (m: string) =>
    ({
      live: ar ? "تسميع مباشر" : tx("live"),
      voice: ar ? "آية آية بالصوت" : tx("aloud, ayah by ayah"),
      type: ar ? "بالكتابة" : tx("by typing"),
      external: ar ? "خارج الموقع" : tx("elsewhere"),
      reveal: ar ? "اكشف بالضغط" : tx("tap to reveal"),
      quiz: ar ? "تمرين" : tx("exercise"),
      random: ar ? "اختبار عشوائي" : tx("random test"),
    })[m] ?? (ar ? "كشف ذاتي" : tx("self check"));

  // ---------- sessions: saving and the result ----------
  const newId = () => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  function targetKeys(target: string, order: "start" | "end" = "start") {
    const parts: { s: number; from: number; to: number }[] = [];
    if (target.startsWith("j")) {
      const j = D.juz.find((x) => x.n === Number(target.slice(1)));
      if (j)
        for (let s = j.s[0]; s <= j.e[0]; s++)
          parts.push({ s, from: s === j.s[0] ? j.s[1] : 1, to: s === j.e[0] ? j.e[1] : countOf(s) });
    } else {
      const s = Number(target.slice(1));
      parts.push({ s, from: 1, to: countOf(s) });
    }
    if (order === "end") parts.reverse();
    return parts.flatMap((r) => Array.from({ length: r.to - r.from + 1 }, (_, i) => `${r.s}:${r.from + i}`));
  }
  function badgeStats(): BadgeStats {
    const mem = new Set(P.memorized());
    const by = new Map<number, number>();
    for (const k of mem) by.set(split(k)[0], (by.get(split(k)[0]) ?? 0) + 1);
    const surahsDone = [...by].filter(([s, n]) => n >= countOf(s)).length;
    const juzDone = D.juz.filter((j) => targetKeys(`j${j.n}`).every((k) => mem.has(k)));
    const log = P.me.log ?? [];
    return {
      memorized: mem.size,
      surahsDone,
      juzDone: juzDone.length,
      juz30: juzDone.some((j) => j.n === 30),
      bestStreak: P.bestStreak(),
      sessions: log.length,
      liveSessions: log.filter((e) => e.m === "live").length,
      perfect: log.filter((e) => !selfRated(e.m) && e.total >= 5 && e.right === e.total).length,
      noPeek: log.some((e) => e.m === "live" && e.total >= 10 && e.right === e.total && !e.peeks),
      minutes: log.reduce((a, e) => a + (e.secs ?? 0), 0) / 60,
      external: log.filter((e) => e.m === "external").length,
      goalsDone: P.goals().filter((g) => targetKeys(g.target).every((k) => mem.has(k))).length,
    };
  }
  /** Saves a session: reviews, the history, the mistakes (with clips) and the recording. */
  async function saveSession(d: SessionData): Promise<Saved> {
    const id = newId();
    if (d.grade !== false)
      for (const it of d.items) {
        if (it.q !== undefined) P.rate(it.key, it.q);
        else P.grade(it.key, it.ok);
      }
    const mistakes: Omit<Mistake, "d">[] = [];
    const clips: [string, Blob][] = [];
    const clipIndex = new Map<Blob, number>();
    for (const it of d.items)
      for (const p of it.problems) {
        const m: Omit<Mistake, "d"> = { k: it.key, w: p.w, t: p.t, s: id };
        if (p.h) m.h = p.h.slice(0, 40);
        if (p.clip) {
          let c = clipIndex.get(p.clip);
          if (c === undefined) {
            c = clipIndex.size;
            clipIndex.set(p.clip, c);
            clips.push([`${id}:${c}`, p.clip]);
          }
          m.c = c;
        }
        mistakes.push(m);
      }
    const keys = d.items.map((x) => x.key).sort(byKey);
    const right = d.items.filter((x) => x.ok).length;
    P.log(
      {
        m: d.mode,
        what: label(keys),
        right,
        total: d.items.length,
        id,
        ...(d.secs ? { secs: d.secs } : {}),
        ...(d.words ? { words: d.words, okWords: d.okWords ?? 0 } : {}),
        ...(d.peeks ? { peeks: d.peeks } : {}),
        ...(d.note ? { note: d.note } : {}),
        wrong: mistakes.filter((m) => m.t === "wrong").length,
        missing: mistakes.filter((m) => m.t === "missing").length,
        ...(d.audio ? { audio: true } : {}),
        ...(keys.length ? { keys: [keys[0]!, keys[keys.length - 1]!] as [string, string] } : {}),
      },
      mistakes,
    );
    // Recordings stay on the device; old ones go.
    if (d.audio) await putBlob("audio", id, d.audio);
    for (const [k, b] of clips) await putBlob("clips", k, b);
    P.reload();
    const all = Object.values(P.root.students);
    const sessions = all
      .flatMap((s) => (s.log ?? []).filter((e) => e.audio && e.id))
      .sort((a, b) => (b.ts ?? 0) - (a.ts ?? 0))
      .map((e) => e.id!);
    const clipKeys = all
      .flatMap((s) => (s.mistakes ?? []).filter((m) => m.s && m.c !== undefined))
      .sort((a, b) => b.d - a.d)
      .map((m) => `${m.s}:${m.c}`);
    void prune(sessions, [...new Set(clipKeys)]);
    const badges = P.earn(earnedBadges(badgeStats()));
    renderStats();
    return { id, badges };
  }

  const problemText = (p: Problem) =>
    p.t === "peek"
      ? `«${p.word}» ${ar ? "(لمحة)" : tx("(peek)")}`
      : `«${p.word}» ${p.t === "wrong" ? (ar ? "(خطأ)" : tx("(wrong)")) : ar ? "(ناقصة)" : tx("(missing)")}${p.h ? ` ← «${p.h}»` : ""}${p.fixed ? (ar ? " (صحّحتها)" : tx(" (put right)")) : ""}`;
  /** Shows a session's result: score, new badges, and each mistake with the reader's voice and the reciter's. */
  function showResult(d: SessionData, saved: Saved | null, next?: Range, goesOn = false) {
    last = { data: d, saved, from: !override && same(passage, currentKeys()) ? range() : null };
    resultBox.hidden = false;
    const right = d.items.filter((x) => x.ok).length;
    const score = d.items.length
      ? ar
        ? `الصحيح ${num(right)} من ${num(d.items.length)}`
        : tx("{0} of {1} right", right, d.items.length)
      : "";
    // The next surah is already on the page: the result says which one it is of.
    const of = goesOn ? `${surahName(split(d.items[0]!.key)[0])}: ` : "";
    $("[data-result-score]").textContent = of + score;
    if (goesOn) say(of + score);
    const nextBtn = $<HTMLButtonElement>("[data-next-passage]");
    nextBtn.hidden = !next || goesOn;
    if (next) {
      const keys = keysOfRange(next);
      nextBtn.textContent = `${T.nextUp} ${label(keys)}`;
      nextBtn.onclick = () => void goOn(next);
      // At hand when it is pressed.
      void textsHere(keys);
    }
    const meta: string[] = [];
    if (d.words)
      meta.push(
        ar
          ? `${num(d.okWords ?? 0)} من ${num(d.words)} كلمة صحيحة (${num(Math.round(((d.okWords ?? 0) / d.words) * 100))}٪)`
          : tx(
              "{0} of {1} words right ({2}%)",
              d.okWords ?? 0,
              d.words,
              Math.round(((d.okWords ?? 0) / d.words) * 100),
            ),
      );
    if (d.peeks) meta.push(ar ? `${num(d.peeks)} لمحة` : tx("{0} peeks", d.peeks));
    if (d.secs) meta.push(`${ar ? "المدة" : tx("Time")} ${clock(d.secs)}`);
    $("[data-result-meta]").textContent = meta.join(" · ");
    const badgeBox = $("[data-result-badges]");
    const fresh = (saved?.badges ?? []).map((id) => BADGES.find((b) => b.id === id)).filter(Boolean);
    badgeBox.hidden = !fresh.length;
    badgeBox.replaceChildren(
      ...fresh.map((b) =>
        el("span", "", `${b!.icon} ${ar ? "وسام جديد" : tx("New badge")}: ${ar ? b!.ar : b!.en}`),
      ),
    );
    $("[data-result-wrong]").replaceChildren(
      ...d.items
        .filter((x) => !x.ok)
        .map((x) => {
          const [s, a] = split(x.key);
          const li = el("li");
          li.append(el("strong", "", `${surahName(s)} ${num(a)}`));
          for (const p of x.problems) {
            const row = el("div", "hz-mistake");
            row.append(el("span", "", problemText(p)));
            if (p.clip) {
              const mine = button(`▶ ${T.myVoice}`, "btn hz-play-mini");
              player(mine, () => playBlob(p.clip!));
              row.append(mine);
            }
            const sheikh = button(`▶ ${T.sheikh}`, "btn hz-play-mini");
            player(sheikh, () => playWord(x.key, p.w));
            row.append(sheikh);
            li.append(row);
          }
          if (x.note) li.append(el("span", "muted small", ` — ${x.note}`));
          else if (!x.problems.length)
            li.append(
              el(
                "span",
                "muted small",
                x.q === 0
                  ? ar
                    ? " — نسيتها"
                    : tx(" — forgot it")
                  : ar
                    ? " — قيّمتها خطأ"
                    : tx(" — marked wrong"),
              ),
            );
          return li;
        }),
    );
    $<HTMLButtonElement>("[data-retry-wrong]").hidden = right === d.items.length;
    $<HTMLButtonElement>("[data-play-session]").hidden = !d.audio;
    $<HTMLButtonElement>("[data-share-recordings]").hidden =
      !d.audio && !(d.mode === "voice" && card?.recordings.size);
    $<HTMLButtonElement>("[data-again]").hidden = !d.items.length;
    $<HTMLButtonElement>("[data-send-report]").hidden = !d.items.length;
    if (!goesOn) resultBox.scrollIntoView({ block: "center", behavior: "smooth" });
  }
  const reportText = () => {
    const d = last?.data;
    if (!d) return "";
    const right = d.items.filter((x) => x.ok).length;
    const keys = d.items.map((x) => x.key).sort(byKey);
    const lines = [
      ar ? "📖 تقرير تسميع — كنوز المحراب" : tx("📖 Recitation report — Kunuz Al Mihrab"),
      ...(P.students().length > 1 ? [`${T.student}: ${P.name}`] : []),
      `${ar ? "المقطع" : tx("Passage")}: ${label(keys)}`,
      `${ar ? "الطريقة" : tx("How")}: ${modeName(d.mode)}`,
      `${ar ? "النتيجة" : tx("Result")}: ${ar ? `الصحيح ${num(right)} من ${num(d.items.length)}` : tx("{0} of {1} right", right, d.items.length)}`,
    ];
    if (d.words)
      lines.push(
        ar
          ? `الكلمات: ${num(d.okWords ?? 0)} من ${num(d.words)} صحيحة`
          : tx("Words: {0} of {1} right", d.okWords ?? 0, d.words),
      );
    if (d.peeks) lines.push(ar ? `اللمحات: ${num(d.peeks)}` : tx("Peeks: {0}", d.peeks));
    if (d.secs) lines.push(`${ar ? "المدة" : tx("Time")}: ${clock(d.secs)}`);
    const bad = d.items.filter((x) => !x.ok);
    if (bad.length) {
      lines.push(ar ? "الأخطاء:" : tx("Mistakes:"));
      for (const x of bad) {
        const [s, a] = split(x.key);
        lines.push(
          `• ${surahName(s)} ${num(a)}${x.problems.length ? `: ${x.problems.map(problemText).join(ar ? "، " : ", ")}` : ""}`,
        );
      }
    }
    lines.push(
      `${ar ? "التاريخ" : tx("Date")}: ${dateText(Date.now(), true)}`,
      `${location.origin}/${D.locale}/hifz`,
    );
    return lines.join("\n");
  };
  const shareText = async (text: string) => {
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    if (nav.share) {
      try {
        await nav.share({ text });
        return;
      } catch (e) {
        if ((e as { name?: string })?.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      say(T.copied ?? "");
    } catch {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
    }
  };
  $<HTMLButtonElement>("[data-send-report]").onclick = () => void shareText(reportText());
  player($("[data-play-session]"), async () => !!last?.data.audio && playBlob(last.data.audio));
  $<HTMLButtonElement>("[data-share-recordings]").onclick = async () => {
    const ext = (b: Blob) =>
      b.type.includes("mp4")
        ? "m4a"
        : b.type.includes("ogg")
          ? "ogg"
          : b.type.includes("wav")
            ? "wav"
            : "webm";
    const safe = (n: string) => n.replace(/[\\/:*?"<>|]/g, "-");
    const d = last?.data;
    const files = d?.audio
      ? [
          new File([d.audio], safe(`${P.name}-${label(d.items.map((x) => x.key))}.${ext(d.audio)}`), {
            type: d.audio.type,
          }),
        ]
      : [...(card?.recordings ?? [])].map(
          ([k, b]) =>
            new File([b], safe(`${P.name}-${surahName(split(k)[0])}-${split(k)[1]}.${ext(b)}`), {
              type: b.type,
            }),
        );
    const nav = navigator as Navigator & {
      canShare?: (d: ShareData) => boolean;
      share?: (d: ShareData) => Promise<void>;
    };
    if (nav.canShare?.({ files }) && nav.share) {
      try {
        await nav.share({ files, text: reportText() });
        return;
      } catch (e) {
        if ((e as { name?: string })?.name === "AbortError") return;
      }
    }
    for (const f of files) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(f);
      a.download = f.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
  };
  startBtn.onclick = () => void startTest(currentKeys());
  $<HTMLButtonElement>("[data-again]").onclick = () => {
    const keys = last?.data.items.map((x) => x.key).sort(byKey) ?? [];
    // The next surah may be the one chosen by now: back to the one this result is of.
    if (last?.from && same(keys, keysOfRange(last.from)) && !same(keys, currentKeys())) {
      applyRange(last.from);
      setOverride(null);
      remember();
    }
    void startTest(keys.length ? keys : currentKeys());
  };
  $<HTMLButtonElement>("[data-retry-wrong]").onclick = () => {
    const keys = (last?.data.items ?? [])
      .filter((r) => !r.ok)
      .map((r) => r.key)
      .sort(byKey);
    if (!keys.length) return;
    // The passage just recited is done with: the next recitation starts afresh.
    void closeAll();
    showTab("learn");
    setOverride({ keys, label: `${ar ? "ما أخطأت فيه" : tx("Your mistakes")}: ${label(keys)}` });
  };

  // ---------- stats ----------
  function renderStats() {
    const due = P.due().length;
    $("[data-stat=memorized]").textContent = num(P.memorized().length);
    $("[data-stat=due]").textContent = num(due);
    $("[data-stat=streak]").textContent = num(P.streak());
    const badge = $("[data-due-badge]");
    badge.hidden = due === 0;
    badge.textContent = num(due);
  }

  // ---------- راجع ----------
  function renderReview() {
    P.reload();
    const due = P.due();
    const summary = $("[data-review-summary]");
    const ul = $("[data-review-list]");
    $<HTMLButtonElement>("[data-start-review]").hidden = due.length === 0;
    if (!due.length) {
      const next = P.nextDue();
      summary.textContent =
        (T.dueNone ?? "") +
        (next !== null
          ? ar
            ? ` أقرب مراجعة ${inDays(next - dayNumber())}.`
            : tx(" The next review is {0}.", inDays(next - dayNumber()))
          : "");
      ul.replaceChildren();
    } else {
      summary.textContent = ar
        ? `مستحق للمراجعة اليوم: ${ayahsAr(due.length)}.`
        : tx("Due for review today: {0} ayahs.", due.length);
      const by = new Map<number, number[]>();
      for (const k of due) {
        const [s, a] = split(k);
        by.set(s, [...(by.get(s) ?? []), a]);
      }
      ul.replaceChildren(
        ...[...by].map(([s, as]) => el("li", "", `${surahName(s)}: ${as.map(num).join(ar ? "، " : ", ")}`)),
      );
    }
    const weak = progress?.weakAyahs(5) ?? [];
    $("[data-review-weak]").replaceChildren(
      ...(weak.length
        ? weak.map(({ key, n }) => {
            const li = el("li");
            const row = el("div");
            row.append(
              el("span", "", progress!.ref(key)),
              el("span", "hz-count-pill", `×${num(Math.ceil(n))}`),
              button(ar ? "سمّعها" : tx("Recite"), "btn hz-play-mini", () => void startTest([key])),
            );
            li.append(row);
            return li;
          })
        : [el("li", "muted", T.noMistakes)]),
    );
  }
  $<HTMLButtonElement>("[data-start-review]").onclick = () => {
    const due = P.due();
    if (due.length) void startTest(due);
  };

  // ---------- backup ----------
  $<HTMLButtonElement>("[data-export]").onclick = () => {
    P.reload();
    const blob = new Blob([JSON.stringify(P.root)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `kunuz-hifz-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  $<HTMLInputElement>("[data-import]").addEventListener("change", async (e) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    try {
      if (!P.merge(JSON.parse(await file.text()))) throw new Error("not a backup");
      refreshAll();
      say(ar ? "تم استرجاع التقدّم." : tx("Progress restored."));
    } catch {
      say(
        ar
          ? "هذا الملف ليس نسخة احتياطية من كنوز المحراب."
          : tx("This file is not a Kunuz Al Mihrab backup."),
      );
    }
  });
  const twoStep = (btn: HTMLButtonElement, normal: string, action: () => void) => {
    let armed = 0;
    let since = 0;
    btn.onclick = () => {
      // A fast double press is one press, not a confirmation.
      if (armed && Date.now() - since < 600) return;
      since = Date.now();
      if (!armed) {
        btn.textContent = T.resetConfirm ?? "";
        armed = window.setTimeout(() => {
          armed = 0;
          btn.textContent = normal;
        }, 4000);
        return;
      }
      clearTimeout(armed);
      armed = 0;
      btn.textContent = normal;
      action();
    };
  };
  twoStep($<HTMLButtonElement>("[data-reset]"), T.reset ?? "", () => {
    P.resetCurrent();
    refreshAll();
  });

  // ---------- students ----------
  const studentSel = $<HTMLSelectElement>("[data-student]");
  function renderStudents() {
    P.reload();
    studentSel.replaceChildren(...P.students().map((n) => new Option(n, n)));
    studentSel.value = P.name;
  }
  const switchStudent = async (name: string) => {
    // What was being recited belongs to the one who recited it.
    await closeAll();
    resultBox.hidden = true;
    P.switchTo(name);
    if (P.me.range) applyRange(P.me.range);
    override = null;
    $("[data-portion]").hidden = true;
    refreshAll();
    void prepareLearn();
  };
  studentSel.addEventListener("change", () => void switchStudent(studentSel.value));
  const addStudent = async () => {
    const name = window.prompt(T.studentName ?? "")?.trim();
    if (!name) return;
    await closeAll();
    if (!P.addStudent(name)) {
      say(ar ? "هذا الاسم موجود بالفعل." : tx("That name is already there."));
      return;
    }
    void switchStudent(P.name);
  };
  $<HTMLButtonElement>("[data-add-student]").onclick = () => void addStudent();
  twoStep($<HTMLButtonElement>("[data-remove-student]"), T.removeStudent ?? "", () => {
    if (panels) for (const m of MODES) panels[m].take();
    shown = null;
    passage = [];
    P.removeStudent(P.name);
    void switchStudent(P.name);
  });
  function refreshAll() {
    P.reload();
    renderStudents();
    renderStats();
    if (tab === "plan") plan?.render();
    if (tab === "progress") progress?.render();
    if (tab === "review") renderReview();
  }

  // ---------- the parts in their own modules ----------
  const ctx: Ctx = {
    ar,
    locale: D.locale,
    T,
    D,
    P,
    $,
    el,
    num,
    ayahsAr,
    ayahsTxt,
    secs,
    clock,
    inDays,
    dateText,
    surahName,
    countOf,
    split,
    label,
    keysBetween,
    keysOfPage,
    pageOfKey,
    wordsOf,
    say,
    chip,
    setChip,
    onChip,
    showTab,
    setOverride,
    currentKeys,
    applyRange,
    startTest: (keys, mode) => void startTest(keys, mode),
    playWord,
    turn,
    awake,
    player,
    playBlob,
    playAyah,
    ayahSeconds: async (key) => {
      const t = await timed(key);
      return t ? (t.end - t.start) / 1000 : 0;
    },
    playKeptClip: async (sid, n) => {
      const blob = await getBlob("clips", `${sid}:${n}`);
      return !!blob && playBlob(blob);
    },
    renderStats,
    saveSession,
    finished,
    sync,
    showResult,
    modeName,
    refreshAll,
    canVoice,
    canLive: false,
    bye,
  };
  live = initLive(ctx);
  card = initCard(ctx);
  panels = { live, reveal: initReveal(ctx), voice: card.voice, type: card.type, quiz: initQuiz(ctx) };
  ctx.canLive = live.supported;
  progress = initProgress(ctx);
  plan = initPlan(ctx, targetKeys);
  identify = initIdentify(ctx);
  if (!live.supported && chip("tmode") === "live") setChip("tmode", canVoice ? "voice" : "reveal");
  $("[data-voice-unsupported]").hidden = canVoice || live.supported;
  showModeOptions();

  // Leaving the page stops sound and microphones; a recitation under way is kept (hifz/live-ui.ts).
  document.addEventListener(
    "astro:before-swap",
    () => {
      stopLearn();
      stopSound();
      leaving.abort();
    },
    { once: true, signal: bye },
  );

  renderStudents();
  renderStats();
  void prepareLearn();
  const hash = location.hash.slice(1);
  if (["review", "progress", "plan", "test"].includes(hash)) showTab(hash);
  // A recitation left unfinished (another page, the tab closed by the phone) waits where it stopped.
  void live.resumeKept().then((keys) => {
    if (!keys || passage.length) return;
    passage = keys;
    if (asked || (hash && hash !== "test")) {
      live!.leave();
      return;
    }
    setChip("tmode", "live");
    showModeOptions();
    if (!same(keys, currentKeys())) setOverride({ keys, label: label(keys) });
    shown = "live";
    showTab("test");
    sync();
  });
}

// Started last, once every constant above is defined; also on visits reached without a reload.
function start() {
  const el = document.getElementById("hifz-data");
  if (!el || el.dataset.ready) return;
  el.dataset.ready = "1";
  init(JSON.parse(el.textContent ?? "{}") as Data);
}
start();
document.addEventListener("astro:page-load", start);
