/**
 * The memorization section (pages/[locale]/hifz.astro): احفظ، سمّع، راجع، خطتي، للمعلّم.
 * Helpers: hifz/store.ts (students, spaced repetition), hifz/align.ts (comparing words),
 * hifz/voice.ts (recording and speech to text), hifz/tajweed.ts (the tajweed rules of an ayah).
 * Audio is the chosen reciter's surah recording with ayah and word timings
 * (/audio-timing/{recitation}/{surah}.json); ayah texts are /data/surah/{n}.json (Uthmani).
 */
import { loadCatalog, type CatalogRecitation } from "../lib/catalog";
import { tajweedNodes } from "../lib/qcom";
import { align, plainWord, toWords, type WordState } from "./hifz/align";
import { Progress, byKey, dayNumber, type Plan, type Range } from "./hifz/store";
import { RULES, rulesOf, tajweedHtml, tajweedWords } from "./hifz/tajweed";
import { Recorder, ReciteError, prepare, transcribe, voiceSupported } from "./hifz/voice";

type Data = {
  locale: string;
  t: Record<string, string>;
  surahs: { n: number; name: string; count: number }[];
  juz: { n: number; s: [number, number]; e: [number, number] }[];
  pages: [number, number, number, number][];
};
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
        .catch(() => null),
    );
  return timings.get(k)!;
};
const split = (key: string) => key.split(":").map(Number) as [number, number];

/** The ayah's words for display: each word with any waqf sign that follows it. */
const displayWords = (text: string): string[] => {
  const out: string[] = [];
  for (const t of text.split(/\s+/).filter(Boolean)) {
    if (plainWord(t) || !out.length) out.push(t);
    else out[out.length - 1] += ` ${t}`;
  }
  return out;
};

function init(D: Data) {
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
  const ayahsTxt = (n: number) => (ar ? ayahsAr(n) : `${n} ayah${n === 1 ? "" : "s"}`);
  const inDays = (n: number) =>
    ar
      ? n <= 1
        ? "غدًا"
        : n === 2
          ? "بعد يومين"
          : `بعد ${num(n)} ${plural.select(n) === "few" ? "أيام" : "يومًا"}`
      : n <= 1
        ? "tomorrow"
        : `in ${n} days`;
  const secs = (s: number) =>
    ar ? `${s.toLocaleString("ar-EG", { maximumFractionDigits: 1 })} ث` : `${s.toFixed(1)} s`;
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
        : `Surah ${surahName(s1)}: ${a1 === a2 ? `ayah ${a1}` : `ayahs ${a1}–${a2}`}`;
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
  const onChip = (group: string, fn: () => void) =>
    document.querySelector(`[data-group="${group}"]`)?.addEventListener("chip", fn);
  let tab = "learn";
  const showTab = (name: string) => {
    tab = name;
    document
      .querySelectorAll("[data-tab]")
      .forEach((x) => x.setAttribute("aria-selected", String((x as HTMLElement).dataset.tab === name)));
    document
      .querySelectorAll<HTMLElement>("[data-pane]")
      .forEach((p) => (p.hidden = p.dataset.pane !== name));
    $("[data-range]").hidden = name === "review" || name === "plan";
    if (name !== "learn") stopLearn();
    if (name !== "test") stopAudio();
    if (name === "review") renderReview();
    if (name === "plan") renderPlan();
    if (name === "teacher") renderStudents();
  };
  document
    .querySelectorAll<HTMLButtonElement>("[data-tab]")
    .forEach((b) => (b.onclick = () => showTab(b.dataset.tab!)));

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
  const ready = Promise.all([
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
      const want = P.me.reciter && recs.some((r) => String(r.id) === P.me.reciter) ? P.me.reciter : "900007";
      sel.reciter.value = recs.some((r) => String(r.id) === want) ? want : String(recs[0]?.id ?? "");
    })
    .catch((e) => console.warn("[kunuz-al-mihrab] reciters unavailable", e));
  const audioUrl = (s: number) => {
    const r = recs.find((x) => String(x.id) === sel.reciter.value);
    if (!r) return null;
    const base = r.server.endsWith("/") ? r.server : `${r.server}/`;
    return `${base.replace(/^https:\/\/kunuzalmihrab\.com/, "")}${String(s).padStart(3, "0")}.mp3`;
  };

  // One audio element for the page (iPhone allows later plays once a tap has started it).
  const audio = new Audio();
  audio.preload = "auto";
  let segEnd = 0;
  let onSegEnd: (() => void) | null = null;
  let onTick: ((ms: number) => void) | null = null;
  let raf = 0;
  const tick = () => {
    const ms = audio.currentTime * 1000;
    onTick?.(ms);
    if (!audio.paused && ms >= segEnd - 25) {
      audio.pause();
      const f = onSegEnd;
      onSegEnd = null;
      onTick = null;
      f?.();
      return;
    }
    if (!audio.paused) raf = requestAnimationFrame(tick);
  };
  /** Plays a piece of surah s's recording (an ayah, or one word of it). */
  async function playPiece(
    s: number,
    start: number,
    end: number,
    rate: number,
    done: () => void,
    wordTick?: (ms: number) => void,
  ) {
    const url = audioUrl(s);
    if (!url) return false;
    if (!audio.src.endsWith(url)) audio.src = url;
    audio.playbackRate = rate;
    cancelAnimationFrame(raf);
    segEnd = end;
    onSegEnd = done;
    onTick = wordTick ?? null;
    const seek = () => {
      audio.currentTime = start / 1000;
    };
    if (audio.readyState >= 1) seek();
    else audio.addEventListener("loadedmetadata", seek, { once: true });
    try {
      await audio.play();
    } catch {
      return false;
    }
    raf = requestAnimationFrame(tick);
    return true;
  }
  async function timed(key: string) {
    await ready;
    const [s, a] = split(key);
    return (await timingOf(sel.reciter.value, s))?.find((x) => x.ayah === a) ?? null;
  }
  async function playAyah(
    key: string,
    rate: number,
    done: () => void,
    wordTick?: (ms: number, t: Timed) => void,
  ) {
    const t = await timed(key);
    if (!t) return false;
    return playPiece(
      split(key)[0],
      t.start,
      t.end,
      rate,
      done,
      wordTick ? (ms) => wordTick(ms, t) : undefined,
    );
  }
  async function playWord(key: string, pos: number) {
    const t = await timed(key);
    const w = t?.words?.find((x) => x[0] === pos);
    if (!t || !w) return;
    stopAudio();
    void playPiece(split(key)[0], w[1], w[2] + 60, 1, () => undefined);
  }
  const stopAudio = () => {
    onSegEnd = null;
    onTick = null;
    cancelAnimationFrame(raf);
    audio.pause();
  };

  // Keeps the screen on while listening.
  type Lock = { release(): Promise<void> };
  let wake: Lock | null = null;
  const keepAwake = async (on: boolean) => {
    try {
      const wl = (navigator as Navigator & { wakeLock?: { request(t: "screen"): Promise<Lock> } }).wakeLock;
      if (on && !wake && wl) wake = await wl.request("screen");
      if (!on && wake) {
        await wake.release();
        wake = null;
      }
    } catch {
      wake = null;
    }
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
  const paint = (el: HTMLElement, states: WordState[]) =>
    el.querySelectorAll<HTMLElement>(".hz-w").forEach((x, i) => {
      x.classList.remove("is-masked", "hz-ok", "hz-bad", "hz-miss");
      const st = states[i];
      x.classList.add(st === "ok" ? "hz-ok" : st === "wrong" ? "hz-bad" : "hz-miss");
    });
  const describe = (states: WordState[]) => {
    const ok = states.filter((s) => s === "ok").length;
    const pct = Math.round((ok / Math.max(1, states.length)) * 100);
    const bad = states.filter((s) => s === "wrong").length;
    const miss = states.filter((s) => s === "missing").length;
    const verdict =
      pct === 100
        ? ar
          ? "ممتاز، تلاوة صحيحة"
          : "Excellent, all correct"
        : pct >= 85
          ? ar
            ? "جيد جدًا"
            : "Very good"
          : ar
            ? "تحتاج مراجعة"
            : "Needs more practice";
    const details = [
      bad ? (ar ? `${num(bad)} خطأ` : `${bad} wrong`) : "",
      miss ? (ar ? `${num(miss)} ناقصة` : `${miss} missing`) : "",
    ].filter(Boolean);
    return `${ar ? `${num(pct)}٪` : `${pct}%`} — ${verdict}${details.length ? ` (${details.join(ar ? "، " : ", ")})` : ""}`;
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
  async function prepareLearn() {
    stopLearn();
    const token = ++prepared;
    const keys = currentKeys();
    const bySurah = new Map<number, string[]>();
    for (const s of new Set(keys.map((k) => split(k)[0])))
      bySurah.set(s, await textsOf(s).catch(() => [] as string[]));
    if (token !== prepared) return;
    learnKeys = keys;
    learnWords = learnKeys.map((k) => {
      const [s, a] = split(k);
      return displayWords(bySurah.get(s)?.[a - 1] ?? "");
    });
    makeUnits();
    pos = { u: 0, k: 0, rep: 1, loop: 1 };
    renderLearn();
    showCount();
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
        sep.textContent = ar ? `سورة ${surahName(s)}` : `Surah ${surahName(s)}`;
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
    const what = keys.length > 1 ? `${label(keys)} (${ar ? "ربط" : "linked"})` : label(keys);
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
  async function step() {
    if (!learnKeys.length) return;
    clearTimeout(gapTimer);
    if (pos.k === 0) unitStarted = Date.now();
    mark();
    showCount();
    const i = ayahIndex();
    const li = list.querySelector<HTMLElement>(`li[data-i="${i}"]`);
    li?.scrollIntoView({ block: "center", behavior: "smooth" });
    const rate = Number(chip("speed")) || 1;
    const ok = await playAyah(
      learnKeys[i]!,
      rate,
      () => {
        li?.querySelectorAll(".is-word").forEach((x) => x.classList.remove("is-word"));
        if (!playing) return;
        const unit = units[pos.u] ?? [];
        if (pos.k + 1 < unit.length) {
          pos.k++;
          gapTimer = window.setTimeout(() => void step(), 250);
          return;
        }
        const gap = Number(chip("gap"));
        if (gap) count.textContent = `${count.textContent} — ${ar ? "ردّد الآن" : "your turn: repeat it"}`;
        gapTimer = window.setTimeout(advance, gap ? (Date.now() - unitStarted) * gap : 300);
      },
      wordTick,
    );
    if (!playing) {
      stopAudio();
      return;
    }
    if (!ok) {
      stopLearn();
      count.textContent = ar
        ? "تعذّر تشغيل التلاوة؛ تحقّق من الاتصال أو جرّب قارئًا آخر."
        : "Could not play the recitation; check the connection or try another reciter.";
    }
  }
  function advance() {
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
      : "Passage finished. Recite it now to fix it in memory.";
    $("[data-test-now]").scrollIntoView({ block: "center", behavior: "smooth" });
  }
  function stopLearn() {
    playing = false;
    clearTimeout(gapTimer);
    stopAudio();
    void keepAwake(false);
    playBtn.textContent = "▶";
    playBtn.setAttribute("aria-label", T.play ?? "");
    mark();
  }
  const togglePlay = () => {
    if (playing) {
      stopLearn();
      return;
    }
    playing = true;
    void keepAwake(true);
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
  onChip("method", () => {
    stopLearn();
    makeUnits();
    pos = { u: 0, k: 0, rep: 1, loop: 1 };
    mark();
    showCount();
  });
  for (const g of ["rep", "loops"]) onChip(g, showCount);
  document.addEventListener("keydown", (e) => {
    if (tab !== "learn" || e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target as HTMLElement;
    if (t.closest("input,textarea,select,button,[contenteditable]")) return;
    const rtl = document.documentElement.dir === "rtl";
    if (e.key === " ") {
      e.preventDefault();
      togglePlay();
    } else if (e.key === "ArrowLeft") move(rtl ? 1 : -1);
    else if (e.key === "ArrowRight") move(rtl ? -1 : 1);
  });
  $<HTMLButtonElement>("[data-test-now]").onclick = () => {
    showTab("test");
    void startTest(currentKeys());
  };

  // ---------- سمّع: test ----------
  const testBox = $("[data-test]");
  const resultBox = $("[data-result]");
  const wordsBox = $("[data-test-words]");
  const voiceBox = $("[data-voice-box]");
  const typeBox = $("[data-type-box]");
  const typeArea = $<HTMLTextAreaElement>("[data-type]");
  const scoreEl = $("[data-score]");
  const mic = $<HTMLButtonElement>("[data-mic]");
  const micLabel = $("[data-mic-label]");
  const vStatus = $("[data-voice-status]");
  const heardEl = $("[data-heard]");
  const compareBox = $("[data-compare]");
  const tjBox = $<HTMLDetailsElement>("[data-tajweed]");
  const gradeBox = $(".hz-grade");
  const gradeBtns = [...document.querySelectorAll<HTMLButtonElement>("[data-grade]")];
  const canVoice = voiceSupported();
  $("[data-voice-unsupported]").hidden = canVoice;
  if (!canVoice) setChip("tmode", "self");
  interface Result {
    key: string;
    ok: boolean;
    problems: string[];
  }
  let queue: string[] = [];
  let qi = 0;
  let results: Result[] = [];
  let testMode = "voice";
  let whole = false;
  let current: { keys: string[]; words: string[][] } | null = null;
  let lastStates: WordState[][] | null = null;
  const recordings = new Map<string, Blob>();
  const recorder = new Recorder();
  let recTimer = 0;
  let assignment: { label: string; by: string; task: string } | null = null;

  const setGradeSuggestion = (ok: boolean | null) =>
    gradeBtns.forEach((b) =>
      b.classList.toggle("is-suggested", ok !== null && (b.dataset.grade === "1") === ok),
    );
  async function startTest(keys: string[]) {
    stopLearn();
    stopAudio();
    recorder.cancel();
    clearInterval(recTimer);
    queue = keys;
    qi = 0;
    results = [];
    recordings.clear();
    testMode = chip("tmode") || "self";
    if (testMode === "voice" && !canVoice) testMode = "self";
    whole = testMode === "voice" && chip("grain") === "all" && keys.length > 1;
    resultBox.hidden = true;
    testBox.hidden = false;
    await showCard();
    testBox.scrollIntoView({ block: "start", behavior: "smooth" });
  }
  async function showCard() {
    const keys = whole ? (qi === 0 ? queue : []) : queue[qi] ? [queue[qi]!] : [];
    if (!keys.length) {
      finishTest();
      return;
    }
    const words: string[][] = [];
    for (const k of keys) {
      const [s, a] = split(k);
      words.push(displayWords((await textsOf(s).catch(() => [] as string[]))[a - 1] ?? ""));
    }
    current = { keys, words };
    lastStates = null;
    const hint = $<HTMLInputElement>("[data-hint-first]").checked;
    if (whole) {
      wordsBox.replaceChildren(
        ...keys.map((k, i) => {
          const p = document.createElement("p");
          p.className = "hz-ayah-line";
          renderWords(p, words[i]!, split(k)[1], (w) => !(hint && w === 0));
          return p;
        }),
      );
    } else renderWords(wordsBox, words[0]!, split(keys[0]!)[1], (w) => !(hint && w === 0));
    $("[data-test-ref]").textContent = label(keys);
    $("[data-test-count]").textContent = whole
      ? ayahsTxt(keys.length)
      : ar
        ? `${num(qi + 1)} من ${num(queue.length)}`
        : `${qi + 1} of ${queue.length}`;
    $("[data-test-bar]").style.inlineSize = `${(qi / Math.max(1, queue.length)) * 100}%`;
    voiceBox.hidden = testMode !== "voice";
    typeBox.hidden = testMode !== "type";
    document
      .querySelectorAll<HTMLElement>("[data-reveal-word],[data-reveal-ayah]")
      .forEach((b) => (b.hidden = testMode !== "self"));
    $<HTMLButtonElement>("[data-listen]").hidden = whole;
    mic.disabled = false;
    mic.setAttribute("aria-pressed", "false");
    micLabel.textContent = T.micStart ?? "";
    vStatus.textContent = "";
    heardEl.hidden = true;
    compareBox.hidden = true;
    compareBox.querySelectorAll("[data-see-result]").forEach((b) => b.remove());
    typeArea.value = "";
    scoreEl.textContent = "";
    setGradeSuggestion(null);
    gradeBox.hidden = whole;
    // The tajweed panel shows the whole ayah, so it opens only once the ayah has been recited.
    tjBox.hidden = true;
    tjBox.open = false;
    if (!whole) void renderTajweed(keys[0]!, words[0]!.length);
  }

  async function renderTajweed(key: string, wordCount: number) {
    const textBox = $("[data-tj-text]");
    const rulesBox = $("[data-tj-rules]");
    textBox.replaceChildren();
    rulesBox.replaceChildren();
    const html = await tajweedHtml(key);
    if (!html || current?.keys[0] !== key) return;
    const tw = tajweedWords(html, wordCount);
    if (!tw) {
      textBox.append(...tajweedNodes(html));
      return;
    }
    tw.forEach((w, i) => {
      const span = document.createElement("span");
      span.className = "hz-tw";
      span.append(...w.nodes);
      span.onclick = () => void playWord(key, i + 1);
      textBox.append(span, " ");
    });
    for (const r of rulesOf(tw)) {
      const info = RULES[r.rule]!;
      const li = document.createElement("li");
      const head = document.createElement("strong");
      const dot = document.createElement("span");
      dot.className = `hz-tj-dot tj-${r.rule}`;
      head.append(dot, ar ? info.ar : info.en);
      const desc = document.createElement("span");
      desc.className = "muted small";
      desc.textContent = ar ? info.dAr : info.dEn;
      const ws = document.createElement("span");
      ws.className = "hz-tj-words";
      for (const i of r.words) {
        const b = document.createElement("button");
        b.type = "button";
        b.lang = "ar";
        b.textContent = tw[i]!.text;
        b.onclick = () => void playWord(key, i + 1);
        ws.append(b);
      }
      li.append(head, desc, ws);
      rulesBox.append(li);
    }
  }

  const showTajweed = () => {
    if (whole || !current || !tjBox.hidden) return;
    tjBox.hidden = false;
    tjBox.open = $<HTMLInputElement>("[data-show-tajweed]").checked;
  };
  // Self check.
  $<HTMLButtonElement>("[data-reveal-word]").onclick = () => {
    wordsBox.querySelector(".is-masked")?.classList.remove("is-masked");
    if (!wordsBox.querySelector(".is-masked")) showTajweed();
  };
  $<HTMLButtonElement>("[data-reveal-ayah]").onclick = () => {
    wordsBox.querySelectorAll(".is-masked").forEach((x) => x.classList.remove("is-masked"));
    showTajweed();
  };
  $<HTMLButtonElement>("[data-listen]").onclick = () => {
    if (!current) return;
    stopAudio();
    void playAyah(current.keys[0]!, 1, () => undefined);
  };
  // Typing.
  $<HTMLButtonElement>("[data-type-check]").onclick = () => {
    if (!current) return;
    const r = align(toWords(typeArea.value), current.words[0]!);
    lastStates = [r.states];
    paint(wordsBox, r.states);
    scoreEl.textContent = describe(r.states);
    setGradeSuggestion(r.states.every((s) => s === "ok"));
    showTajweed();
  };
  // Voice.
  const voiceError = (e: unknown) => {
    const code = e instanceof ReciteError ? e.code : (e as { name?: string })?.name;
    const msg: Record<string, [string, string]> = {
      NotAllowedError: [
        "اسمح للموقع باستخدام الميكروفون من إعدادات المتصفح ثم أعد المحاولة.",
        "Allow this site to use the microphone in your browser settings, then try again.",
      ],
      NotFoundError: ["لم نجد ميكروفونًا في هذا الجهاز.", "No microphone was found on this device."],
      silent: [
        "لم نسمع صوتًا واضحًا. اقترب من الميكروفون وأعد المحاولة.",
        "We could not hear you clearly. Move closer to the microphone and try again.",
      ],
      slow: ["انتظر دقيقة ثم أعد المحاولة.", "Please wait a minute and try again."],
      network: ["تحقّق من اتصال الإنترنت ثم أعد المحاولة.", "Check your connection and try again."],
      unavailable: [
        "التسميع بالصوت غير متاح الآن؛ اختر «أكشف بنفسي».",
        "Reciting aloud is unavailable now; choose «I reveal it myself».",
      ],
      long: [
        "التسجيل أطول من ربع ساعة؛ قسّمه إلى مقاطع أقصر.",
        "The recording is longer than 15 minutes; split it into shorter parts.",
      ],
    };
    const m = msg[code === "SecurityError" ? "NotAllowedError" : (code ?? "")] ?? [
      "تعذّر التصحيح الآن، جرّب بعد قليل أو اختر «أكشف بنفسي».",
      "Could not check it now; try again shortly or choose «I reveal it myself».",
    ];
    vStatus.textContent = ar ? m[0] : m[1];
  };
  mic.onclick = async () => {
    if (!current) return;
    if (recorder.active) {
      clearInterval(recTimer);
      mic.disabled = true;
      mic.setAttribute("aria-pressed", "false");
      micLabel.textContent = T.micStart ?? "";
      vStatus.textContent = T.listening ?? "";
      const card = current;
      try {
        const blob = await recorder.stop();
        recordings.set(whole ? "all" : card.keys[0]!, blob);
        const { text, speech } = await transcribe(await prepare(blob));
        if (!text) throw new ReciteError("silent");
        if (current !== card) return;
        const r = align(toWords(text), card.words.flat());
        const per: WordState[][] = [];
        let at = 0;
        for (const w of card.words) {
          per.push(r.states.slice(at, at + w.length));
          at += w.length;
        }
        lastStates = per;
        if (whole)
          wordsBox.querySelectorAll<HTMLElement>(".hz-ayah-line").forEach((p, i) => paint(p, per[i] ?? []));
        else paint(wordsBox, per[0]!);
        heardEl.hidden = false;
        heardEl.textContent = `${T.heard}: «${text}»`;
        scoreEl.textContent = describe(r.states);
        if (!whole) {
          // How long the recitation took beside the reciter's: a hint for the prolongations, not a verdict.
          const t = await timed(card.keys[0]!);
          if (t && speech > 0) {
            const sheikh = (t.end - t.start) / 1000;
            const fast = speech < sheikh * 0.5;
            const note = document.createElement("span");
            note.className = "hz-tempo";
            note.textContent = ar
              ? `مدة تلاوتك ${secs(speech)}، ومدة تلاوة الشيخ ${secs(sheikh)}.${fast ? " تلاوتك أسرع بكثير؛ تأكّد من إعطاء المدود والغنن حقّها." : ""}`
              : `You took ${secs(speech)}; the reciter took ${secs(sheikh)}.${fast ? " You were much faster; make sure the prolongations and ghunnah get their full length." : ""}`;
            scoreEl.append(note);
          }
        }
        vStatus.textContent = "";
        compareBox.hidden = false;
        $<HTMLButtonElement>("[data-play-sheikh]").hidden = whole;
        setGradeSuggestion(r.states.every((s) => s === "ok"));
        showTajweed();
        if (whole) finishWhole(per);
      } catch (e) {
        voiceError(e);
      } finally {
        mic.disabled = false;
      }
      return;
    }
    stopAudio();
    try {
      await recorder.start();
    } catch (e) {
      voiceError(e);
      return;
    }
    mic.setAttribute("aria-pressed", "true");
    micLabel.textContent = T.micStop ?? "";
    heardEl.hidden = true;
    compareBox.hidden = true;
    scoreEl.textContent = "";
    const limit = whole ? 600 : 180;
    const meter = () => {
      if (!recorder.active) {
        mic.style.removeProperty("--lvl");
        return;
      }
      mic.style.setProperty("--lvl", Math.min(1, recorder.level() * 2.5).toFixed(2));
      requestAnimationFrame(meter);
    };
    requestAnimationFrame(meter);
    recTimer = window.setInterval(() => {
      const s = Math.floor((Date.now() - recorder.started) / 1000);
      vStatus.textContent = `⏺ \u2066${num(Math.floor(s / 60))}:${num(s % 60).padStart(2, num(0))}\u2069`;
      if (s >= limit) mic.click();
    }, 500);
  };
  $<HTMLButtonElement>("[data-voice-retry]").onclick = () => {
    if (!current) return;
    stopAudio();
    if (whole) {
      results = [];
      qi = 0;
    }
    void showCard();
  };
  $<HTMLButtonElement>("[data-play-mine]").onclick = () => {
    const blob = recordings.get(whole ? "all" : (current?.keys[0] ?? ""));
    if (!blob) return;
    stopAudio();
    const a = new Audio(URL.createObjectURL(blob));
    a.onended = () => URL.revokeObjectURL(a.src);
    void a.play();
  };
  $<HTMLButtonElement>("[data-play-sheikh]").onclick = () => {
    if (!current) return;
    stopAudio();
    void playAyah(current.keys[0]!, 1, () => undefined);
  };
  const problemsOf = (words: string[], states: WordState[]) =>
    states
      .map((s, i) =>
        s === "ok"
          ? ""
          : `«${words[i]}» ${s === "wrong" ? (ar ? "(خطأ)" : "(wrong)") : ar ? "(ناقصة)" : "(missing)"}`,
      )
      .filter(Boolean);
  gradeBtns.forEach(
    (b) =>
      (b.onclick = () => {
        if (!current || whole) return;
        const ok = b.dataset.grade === "1";
        const key = current.keys[0]!;
        P.grade(key, ok);
        results.push({ key, ok, problems: lastStates ? problemsOf(current.words[0]!, lastStates[0]!) : [] });
        stopAudio();
        qi++;
        renderStats();
        void showCard();
      }),
  );
  function finishWhole(per: WordState[][]) {
    const card = current;
    if (!card) return;
    results = [];
    card.keys.forEach((key, i) => {
      const states = per[i] ?? [];
      const ok = states.length > 0 && states.every((s) => s === "ok");
      P.grade(key, ok);
      results.push({ key, ok, problems: problemsOf(card.words[i]!, states) });
    });
    renderStats();
    const done = document.createElement("button");
    done.type = "button";
    done.className = "btn btn-primary";
    done.dataset.seeResult = "1";
    done.textContent = ar ? "اعرض النتيجة" : "See the result";
    done.onclick = () => {
      qi = queue.length;
      finishTest();
    };
    compareBox.append(done);
  }
  const modeName = (m: string) =>
    m === "voice"
      ? ar
        ? "بالصوت"
        : "aloud"
      : m === "type"
        ? ar
          ? "بالكتابة"
          : "by typing"
        : ar
          ? "كشف ذاتي"
          : "self check";
  function finishTest() {
    current = null;
    testBox.hidden = true;
    resultBox.hidden = false;
    const right = results.filter((r) => r.ok).length;
    $("[data-result-score]").textContent = ar
      ? `الصحيح ${num(right)} من ${num(results.length)}`
      : `${right} of ${results.length} right`;
    $("[data-result-wrong]").replaceChildren(
      ...results
        .filter((r) => !r.ok)
        .map((r) => {
          const [s, a] = split(r.key);
          const li = document.createElement("li");
          li.textContent = `${surahName(s)} ${num(a)}${r.problems.length ? `: ${r.problems.join(ar ? "، " : ", ")}` : ""}`;
          return li;
        }),
    );
    $<HTMLButtonElement>("[data-retry-wrong]").hidden = right === results.length;
    $<HTMLButtonElement>("[data-share-recordings]").hidden = recordings.size === 0;
    if (results.length)
      P.log({
        m: testMode,
        what: label(results.map((r) => r.key).sort(byKey)),
        right,
        total: results.length,
      });
    renderStats();
    resultBox.scrollIntoView({ block: "center", behavior: "smooth" });
  }
  const reportText = () => {
    const right = results.filter((r) => r.ok).length;
    const date = new Date().toLocaleDateString(ar ? "ar-EG" : "en-GB", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    const lines = [
      ar ? "📖 تقرير تسميع — كنوز المحراب" : "📖 Recitation report — Kunuz Al Mihrab",
      `${T.student}: ${P.name}`,
      ...(assignment
        ? [`${T.assignment}: ${assignment.label}${assignment.by ? ` (${assignment.by})` : ""}`]
        : []),
      `${ar ? "المقطع" : "Passage"}: ${label(results.map((r) => r.key).sort(byKey))}`,
      `${ar ? "الطريقة" : "How"}: ${modeName(testMode)}`,
      `${ar ? "النتيجة" : "Result"}: ${ar ? `الصحيح ${num(right)} من ${num(results.length)}` : `${right} of ${results.length} right`}`,
    ];
    const bad = results.filter((r) => !r.ok);
    if (bad.length) {
      lines.push(ar ? "الأخطاء:" : "Mistakes:");
      for (const r of bad) {
        const [s, a] = split(r.key);
        lines.push(
          `• ${surahName(s)} ${num(a)}${r.problems.length ? `: ${r.problems.join(ar ? "، " : ", ")}` : ""}`,
        );
      }
    }
    lines.push(`${ar ? "التاريخ" : "Date"}: ${date}`, `${location.origin}/${D.locale}/hifz`);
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
  $<HTMLButtonElement>("[data-share-recordings]").onclick = async () => {
    const ext = (b: Blob) => (b.type.includes("mp4") ? "m4a" : b.type.includes("ogg") ? "ogg" : "webm");
    const files = [...recordings].map(([k, b]) => {
      const name = k === "all" ? label(queue) : `${surahName(split(k)[0])}-${split(k)[1]}`;
      return new File([b], `${P.name}-${name}.${ext(b)}`.replace(/[\\/:*?"<>|]/g, "-"), { type: b.type });
    });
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
  $<HTMLButtonElement>("[data-start-test]").onclick = () => void startTest(currentKeys());
  $<HTMLButtonElement>("[data-again]").onclick = () => void startTest(queue);
  $<HTMLButtonElement>("[data-retry-wrong]").onclick = () => {
    const keys = results
      .filter((r) => !r.ok)
      .map((r) => r.key)
      .sort(byKey);
    if (!keys.length) return;
    showTab("learn");
    setOverride({ keys, label: `${ar ? "ما أخطأت فيه" : "Your mistakes"}: ${label(keys)}` });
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
  const logLine = (e: { d: number; m: string; what: string; right: number; total: number }) => {
    const date = new Date((e.d + 0.5) * 86400000).toLocaleDateString(ar ? "ar-EG" : "en-GB", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
    return [date, e.what, `${num(e.right)}/${num(e.total)}`, modeName(e.m)];
  };
  function renderReview() {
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
            : ` The next review is ${inDays(next - dayNumber())}.`
          : "");
      ul.replaceChildren();
    } else {
      summary.textContent = ar
        ? `مستحق للمراجعة اليوم: ${ayahsAr(due.length)}.`
        : `Due for review today: ${due.length} ayahs.`;
      const by = new Map<number, number[]>();
      for (const k of due) {
        const [s, a] = split(k);
        by.set(s, [...(by.get(s) ?? []), a]);
      }
      ul.replaceChildren(
        ...[...by].map(([s, as]) => {
          const li = document.createElement("li");
          li.textContent = `${surahName(s)}: ${as.map(num).join(ar ? "، " : ", ")}`;
          return li;
        }),
      );
    }
    const log = P.me.log ?? [];
    const rows = log.slice(0, 12).map((e) => {
      const li = document.createElement("li");
      for (const part of logLine(e)) {
        const s = document.createElement("span");
        s.textContent = part;
        li.append(s);
      }
      return li;
    });
    if (!rows.length) {
      const li = document.createElement("li");
      li.textContent = ar ? "لم تسمّع بعد." : "No recitations yet.";
      rows.push(li);
    }
    $("[data-log]").replaceChildren(...rows);
  }
  $<HTMLButtonElement>("[data-start-review]").onclick = () => {
    const due = P.due();
    if (!due.length) return;
    showTab("test");
    void startTest(due);
  };

  // ---------- خطتي ----------
  const targetSel = $<HTMLSelectElement>("[data-target]");
  const targetKeys = (target: string, order: "start" | "end") => {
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
  };
  const plan = (): Plan => {
    const p = P.me.plan as (Partial<Plan> & { perDay?: number }) | undefined;
    return {
      target: p?.target ?? "j30",
      unit: p?.unit ?? "ayah",
      amount: p?.amount ?? p?.perDay ?? 5,
      order: p?.order ?? "end",
    };
  };
  const amounts = (unit: string) => (unit === "page" ? ["1", "2"] : ["3", "5", "10", "15", "20"]);
  const fillAmounts = (unit: string, value: number) => {
    const box = $("[data-group=amount]");
    const list = amounts(unit);
    const v = list.includes(String(value)) ? String(value) : list[unit === "page" ? 0 : 1]!;
    box.replaceChildren(
      ...list.map((x) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "hz-chip";
        b.dataset.v = x;
        b.setAttribute("aria-pressed", String(x === v));
        b.textContent =
          unit === "page"
            ? ar
              ? x === "1"
                ? "صفحة واحدة"
                : "صفحتان"
              : `${x} page${x === "1" ? "" : "s"}`
            : num(Number(x));
        return b;
      }),
    );
  };
  const savePlan = () => {
    P.update((s) => {
      s.plan = {
        target: targetSel.value,
        unit: chip("unit") === "page" ? "page" : "ayah",
        amount: Number(chip("amount")) || (chip("unit") === "page" ? 1 : 5),
        order: chip("order") === "start" ? "start" : "end",
      };
    });
    renderPlan();
  };
  targetSel.addEventListener("change", savePlan);
  onChip("unit", () => {
    fillAmounts(chip("unit"), chip("unit") === "page" ? 1 : 5);
    savePlan();
  });
  for (const g of ["amount", "order"]) onChip(g, savePlan);
  let todayPortion: { keys: string[]; label: string } | null = null;
  function renderPlan() {
    const p = plan();
    targetSel.value = p.target;
    setChip("unit", p.unit);
    fillAmounts(p.unit, p.amount);
    setChip("order", p.order);
    const keys = targetKeys(p.target, p.order);
    const mem = new Set(P.memorized());
    const done = keys.filter((k) => mem.has(k)).length;
    const first = keys.find((k) => !mem.has(k));
    const today = $("[data-today]");
    const startBtn = $<HTMLButtonElement>("[data-start-today]");
    if (!first) {
      todayPortion = null;
      today.textContent = T.done ?? "";
      startBtn.hidden = true;
    } else {
      let portion: string[];
      let what: string;
      const inTarget = new Set(keys);
      if (p.unit === "page") {
        const pages: number[] = [];
        for (const k of keys.slice(keys.indexOf(first))) {
          const pg = pageOfKey(k);
          if (!pages.includes(pg) && keysOfPage(pg).some((x) => inTarget.has(x) && !mem.has(x)))
            pages.push(pg);
          if (pages.length >= p.amount) break;
        }
        portion = pages.flatMap((pg) => keysOfPage(pg).filter((x) => inTarget.has(x)));
        what = `${ar ? (pages.length > 1 ? "الصفحتان" : "الصفحة") : pages.length > 1 ? "Pages" : "Page"} ${pages
          .map(num)
          .join(ar ? " و" : " & ")} — ${label(portion)}`;
      } else {
        const [s, a] = split(first);
        let to = a;
        while (
          to - a + 1 < p.amount &&
          to < countOf(s) &&
          inTarget.has(`${s}:${to + 1}`) &&
          !mem.has(`${s}:${to + 1}`)
        )
          to++;
        portion = keysBetween(s, a, s, to);
        what = label(portion);
      }
      todayPortion = { keys: portion, label: `${T.portion}: ${what}` };
      today.textContent = what;
      startBtn.hidden = false;
    }
    $("[data-target-progress]").textContent = ar
      ? `${P.name}: حفظ ${num(done)} من ${ayahsAr(keys.length, true)} في هذا المقطع (${num(Math.round((done / keys.length) * 100))}٪)، وفي القرآن كله ${num(mem.size)} من ٦٢٣٦.`
      : `${P.name}: ${done} of ${keys.length} ayahs memorized here (${Math.round((done / keys.length) * 100)}%); ${mem.size} of 6236 in the whole Quran.`;
    $("[data-target-bar]").style.inlineSize = `${(done / Math.max(1, keys.length)) * 100}%`;
    const by = new Map<number, number>();
    for (const k of mem) {
      const s = split(k)[0];
      by.set(s, (by.get(s) ?? 0) + 1);
    }
    $("[data-surah-progress]").replaceChildren(
      ...[...by]
        .sort((x, y) => x[0] - y[0])
        .map(([s, c]) => {
          const li = document.createElement("li");
          const name = document.createElement("span");
          name.textContent = surahName(s);
          const cnt = document.createElement("span");
          cnt.className = "muted small";
          cnt.textContent = `${num(c)} / ${num(countOf(s))}`;
          const bar = document.createElement("div");
          bar.className = "hz-progress";
          const fill = document.createElement("span");
          fill.style.inlineSize = `${(c / countOf(s)) * 100}%`;
          bar.append(fill);
          li.append(name, cnt, bar);
          return li;
        }),
    );
  }
  $<HTMLButtonElement>("[data-start-today]").onclick = () => {
    if (!todayPortion) return;
    showTab("learn");
    setOverride(todayPortion);
  };

  // Printable report.
  $<HTMLButtonElement>("[data-print]").onclick = () => {
    const area = $("[data-print-area]");
    const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = "") => {
      const x = document.createElement(tag);
      x.textContent = text;
      return x;
    };
    const mem = P.memorized();
    const by = new Map<number, number>();
    for (const k of mem) by.set(split(k)[0], (by.get(split(k)[0]) ?? 0) + 1);
    const table = el("table");
    const head = el("tr");
    head.append(
      el("th", ar ? "السورة" : "Surah"),
      el("th", ar ? "المحفوظ" : "Memorized"),
      el("th", ar ? "عدد الآيات" : "Ayahs"),
    );
    table.append(head);
    for (const [s, c] of [...by].sort((a, b) => a[0] - b[0])) {
      const tr = el("tr");
      tr.append(el("td", surahName(s)), el("td", num(c)), el("td", num(countOf(s))));
      table.append(tr);
    }
    const log = el("table");
    const lh = el("tr");
    lh.append(
      el("th", ar ? "التاريخ" : "Date"),
      el("th", ar ? "المقطع" : "Passage"),
      el("th", ar ? "النتيجة" : "Result"),
      el("th", ar ? "الطريقة" : "How"),
    );
    log.append(lh);
    for (const e of (P.me.log ?? []).slice(0, 30)) {
      const tr = el("tr");
      for (const part of logLine(e)) tr.append(el("td", part));
      log.append(tr);
    }
    const date = new Date().toLocaleDateString(ar ? "ar-EG" : "en-GB", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    area.replaceChildren(
      el("h1", ar ? "تقرير الحفظ — كنوز المحراب" : "Memorization report — Kunuz Al Mihrab"),
      el("p", `${T.student}: ${P.name} · ${date}`),
      el(
        "p",
        ar
          ? `المحفوظ: ${ayahsAr(mem.length)} من ٦٢٣٦ · للمراجعة اليوم: ${num(P.due().length)} · أيام متتالية: ${num(P.streak())}`
          : `Memorized: ${mem.length} of 6236 ayahs · Due today: ${P.due().length} · Day streak: ${P.streak()}`,
      ),
      el("h2", ar ? "المحفوظ حسب السورة" : "By surah"),
      table,
      el("h2", ar ? "آخر التسميعات" : "Recent recitations"),
      log,
    );
    area.dir = document.documentElement.dir;
    window.print();
  };

  // Backup.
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
      say(ar ? "تم استرجاع التقدّم." : "Progress restored.");
    } catch {
      say(ar ? "هذا الملف ليس نسخة احتياطية من كنوز المحراب." : "This file is not a Kunuz Al Mihrab backup.");
    }
  });
  const twoStep = (btn: HTMLButtonElement, normal: string, action: () => void) => {
    let armed = 0;
    btn.onclick = () => {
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
    $("[data-students-list]").replaceChildren(
      ...P.students().map((n) => {
        const li = document.createElement("li");
        if (n === P.name) li.setAttribute("aria-current", "true");
        const a = document.createElement("button");
        a.type = "button";
        a.className = "btn";
        a.textContent = n;
        a.onclick = () => switchStudent(n);
        const memo = Object.values(P.root.students[n]?.cards ?? {}).filter((x) => x.l >= 1).length;
        const c = document.createElement("span");
        c.className = "muted small";
        c.textContent = ar ? `${num(memo)} آية محفوظة` : `${memo} ayahs memorized`;
        li.append(a, c);
        return li;
      }),
    );
  }
  const switchStudent = (name: string) => {
    P.switchTo(name);
    if (P.me.range) applyRange(P.me.range);
    override = null;
    $("[data-portion]").hidden = true;
    refreshAll();
    void prepareLearn();
  };
  studentSel.addEventListener("change", () => switchStudent(studentSel.value));
  const addStudent = () => {
    const name = window.prompt(T.studentName ?? "")?.trim();
    if (!name) return;
    if (!P.addStudent(name)) {
      say(ar ? "هذا الاسم موجود بالفعل." : "That name is already there.");
      return;
    }
    switchStudent(P.name);
  };
  $<HTMLButtonElement>("[data-add-student]").onclick = addStudent;
  $<HTMLButtonElement>("[data-add-student-2]").onclick = addStudent;
  twoStep($<HTMLButtonElement>("[data-remove-student]"), T.removeStudent ?? "", () => {
    P.removeStudent(P.name);
    switchStudent(P.name);
  });
  function refreshAll() {
    P.reload();
    renderStudents();
    renderStats();
    if (tab === "plan") renderPlan();
    if (tab === "review") renderReview();
  }

  // ---------- للمعلّم ----------
  $<HTMLButtonElement>("[data-make-link]").onclick = () => {
    const r = range();
    const q = new URLSearchParams({ w: "1" });
    const keys = currentKeys();
    const [s1, a1] = split(keys[0] ?? "1:1");
    const [s2, a2] = split(keys[keys.length - 1] ?? "1:1");
    if (!override && r.kind === "page") q.set("p", String(r.p));
    else if (s1 === s2) {
      q.set("s", String(s1));
      q.set("f", String(a1));
      q.set("t", String(a2));
    } else q.set("p", String(pageOfKey(keys[0]!)));
    q.set("task", chip("task") || "voice");
    const by = $<HTMLInputElement>("[data-teacher-name]").value.trim().slice(0, 40);
    const note = $<HTMLInputElement>("[data-assign-note-in]").value.trim().slice(0, 140);
    if (by) q.set("by", by);
    if (note) q.set("note", note);
    $<HTMLInputElement>("[data-link-out]").value = `${location.origin}/${D.locale}/hifz?${q}`;
    $("[data-link-box]").hidden = false;
  };
  $<HTMLButtonElement>("[data-copy-link]").onclick = async () => {
    const input = $<HTMLInputElement>("[data-link-out]");
    try {
      await navigator.clipboard.writeText(input.value);
      say(T.copied ?? "");
    } catch {
      input.select();
    }
  };
  $<HTMLButtonElement>("[data-share-link]").onclick = () => {
    const url = $<HTMLInputElement>("[data-link-out]").value;
    const note = $<HTMLInputElement>("[data-assign-note-in]").value.trim();
    void shareText(
      `${ar ? "📌 واجب الحفظ" : "📌 Memorization assignment"}${note ? `: ${note}` : ""}\n${url}`,
    );
  };
  // Checking a student's recording from a file.
  $<HTMLInputElement>("[data-check-file]").addEventListener("change", async (e) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    const status = $("[data-check-status]");
    const out = $("[data-check-out]");
    out.replaceChildren();
    if (file.size > 60 * 1024 * 1024) {
      status.textContent = ar
        ? "الملف كبير جدًا؛ اختر تسجيلًا أقصر من ربع ساعة."
        : "The file is too large; choose a recording shorter than 15 minutes.";
      return;
    }
    status.textContent = T.listening ?? "";
    const keys = currentKeys();
    const words: string[][] = [];
    try {
      for (const k of keys) {
        const [s, a] = split(k);
        words.push(displayWords((await textsOf(s))[a - 1] ?? ""));
      }
      let audioFile;
      try {
        audioFile = await prepare(file);
      } catch (err) {
        status.textContent =
          err instanceof ReciteError && err.code === "long"
            ? ar
              ? "التسجيل أطول من ربع ساعة؛ قسّمه إلى مقاطع أقصر."
              : "The recording is longer than 15 minutes; split it into shorter parts."
            : ar
              ? "تعذّر قراءة هذا الملف في متصفحك؛ جرّب ملفًا آخر أو متصفح كروم."
              : "Your browser cannot read this file; try another file or Chrome.";
        return;
      }
      const { text } = await transcribe(audioFile);
      const r = align(toWords(text), words.flat());
      let at = 0;
      let okAyahs = 0;
      keys.forEach((k, i) => {
        const st = r.states.slice(at, at + words[i]!.length);
        at += words[i]!.length;
        if (st.every((x) => x === "ok")) okAyahs++;
        const p = document.createElement("p");
        p.className = "ayah-text hz-words";
        renderWords(p, words[i]!, split(k)[1], () => false);
        paint(p, st);
        out.append(p);
      });
      const heard = document.createElement("p");
      heard.className = "hz-heard";
      heard.textContent = `${T.heard}: «${text}»`;
      out.append(heard);
      status.textContent = `${label(keys)} — ${describe(r.states)} · ${
        ar
          ? `${num(okAyahs)} من ${ayahsAr(keys.length, true)} بلا خطأ`
          : `${okAyahs} of ${keys.length} ayahs without a mistake`
      }`;
    } catch (err) {
      const code = err instanceof ReciteError ? err.code : "";
      status.textContent =
        code === "silent"
          ? ar
            ? "لم نسمع في الملف تلاوة واضحة."
            : "No clear recitation was heard in the file."
          : ar
            ? "تعذّر التصحيح الآن، جرّب بعد قليل."
            : "Could not check it now; try again shortly.";
    }
  });

  // ---------- an assignment link ----------
  {
    const q = new URLSearchParams(location.search);
    if (q.get("w") === "1") {
      const int = (k: string, max: number) => {
        const v = Number(q.get(k));
        return Number.isInteger(v) && v >= 1 && v <= max ? v : 0;
      };
      const task = ["voice", "learn", "type"].includes(q.get("task") ?? "") ? q.get("task")! : "voice";
      const p = int("p", 604);
      const s = int("s", 114);
      let keys: string[] = [];
      if (p) keys = keysOfPage(p);
      else if (s) {
        const f = Math.min(int("f", 286) || 1, countOf(s));
        const t = Math.min(Math.max(int("t", 286) || f, f), countOf(s));
        keys = keysBetween(s, f, s, t);
      }
      if (keys.length) {
        const by = (q.get("by") ?? "").slice(0, 40);
        const note = (q.get("note") ?? "").slice(0, 140);
        const taskName = task === "learn" ? T.taskLearn : task === "type" ? T.taskType : T.taskVoice;
        assignment = { label: label(keys), by, task };
        $("[data-assign]").hidden = false;
        $("[data-assign-text]").textContent =
          `${label(keys)} — ${taskName}${by ? ` · ${ar ? "المعلّم" : "Teacher"}: ${by}` : ""}`;
        const noteEl = $("[data-assign-note]");
        noteEl.hidden = !note;
        noteEl.textContent = note;
        $<HTMLButtonElement>("[data-assign-start]").onclick = () => {
          if (p) applyRange({ kind: "page", s: 1, from: 1, to: 1, p });
          else
            applyRange({
              kind: "ayahs",
              s,
              from: split(keys[0]!)[1],
              to: split(keys[keys.length - 1]!)[1],
              p: 1,
            });
          override = null;
          $("[data-portion]").hidden = true;
          if (task === "learn") {
            showTab("learn");
            void prepareLearn();
          } else {
            setChip("tmode", task === "type" ? "type" : canVoice ? "voice" : "self");
            showTab("test");
            void startTest(keys);
          }
        };
      }
    }
  }

  // ---------- the guide: open on the first visit ----------
  // (Opened by itself once; it stays one tap away afterwards.)
  const guide = $<HTMLDetailsElement>("[data-guide]");
  if (!P.root.guideSeen && $("[data-assign]").hidden) {
    guide.open = true;
    P.reload();
    P.root.guideSeen = true;
    P.save();
  }

  // Leaving the page stops sound and recording.
  document.addEventListener(
    "astro:before-swap",
    () => {
      stopLearn();
      recorder.cancel();
      clearInterval(recTimer);
    },
    { once: true },
  );

  renderStudents();
  renderStats();
  void prepareLearn();
  if (location.hash === "#review") showTab("review");
  else if (location.hash === "#plan") showTab("plan");
  else if (location.hash === "#teacher") showTab("teacher");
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
