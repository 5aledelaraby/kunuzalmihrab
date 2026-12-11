/**
 * The memorization section (pages/[locale]/hifz.astro).
 *
 * احفظ — plays a passage ayah by ayah from the chosen reciter's surah recording, using the ayah and
 * word timings (/audio-timing/{recitation}/{surah}.json): each ayah is repeated as many times as
 * chosen, then the whole passage; an optional silence after each ayah (as long as the ayah, or
 * twice) leaves time to repeat it aloud. The text can be shown, reduced to each ayah's first word,
 * or hidden; the word being recited is coloured.
 * سمّع — the ayahs one by one with their words hidden: reveal a word or the whole ayah, listen to
 * check, then mark it right or wrong; or type the ayah and see which words were right.
 * راجع — spaced repetition: a right answer schedules the next review 1, 2, 4, 7, 15, 30, 60 and
 * then 120 days later; a mistake brings the ayah back the next day.
 * خطتي — a daily portion of new ayahs from a juz or surah, progress, and a backup file.
 *
 * Progress is stored on this device only (localStorage, key kunuz:v1:hifz).
 */
import { loadCatalog, type CatalogRecitation } from "../lib/catalog";
import { KEYS, read, write } from "../lib/storage";

type Data = {
  locale: string;
  t: Record<string, string>;
  surahs: { n: number; name: string; count: number }[];
  juz: { n: number; s: [number, number]; e: [number, number] }[];
};
type Timed = { ayah: number; start: number; end: number; words?: [number, number, number][] };
interface CardState {
  /** Level: 0 after a mistake, then one more for each right answer. */
  l: number;
  /** Day number (local) when it is due again. */
  d: number;
  /** Day number of the last answer. */
  t: number;
}
interface Plan {
  target: string;
  perDay: number;
  order: "start" | "end";
}
interface Store {
  v: 1;
  cards: Record<string, CardState>;
  days: number[];
  plan?: Plan;
  range?: { s: number; from: number; to: number };
  reciter?: string;
}

const INTERVALS = [1, 2, 4, 7, 15, 30, 60, 120];
const EMPTY: Store = { v: 1, cards: {}, days: [] };
const dayNumber = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
const load = (): Store => {
  const s = read<Store>(KEYS.hifz, EMPTY);
  return s && s.v === 1 && s.cards ? { ...EMPTY, ...s } : { ...EMPTY };
};
const save = (s: Store) => write(KEYS.hifz, s);

// Ayah texts (/data/surah/N.json, Uthmani script) and timings, each loaded once.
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

/** Letters only, for comparing what was typed with the ayah (marks, vowels and hamza forms aside). */
const plainWord = (w: string) =>
  w
    .replace(/[ؐ-ًؚ-ٟۖ-ۭـ]/g, "")
    .replace(/ٰ/g, "ا")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^ء-ي]/g, "");
function editDistance(a: string, b: string): number {
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0]!;
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cur = d[j]!;
      d[j] = Math.min(d[j]! + 1, d[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
  }
  return d[b.length]!;
}
/** A typed word matches an ayah word when it is the same, or one letter off in a longer word. */
const sameWord = (typed: string, word: string) => {
  const a = plainWord(typed);
  const b = plainWord(word);
  if (!a || !b) return false;
  return a === b || (b.length >= 4 && editDistance(a, b) <= 1) || a.replace(/ا/g, "") === b.replace(/ا/g, "");
};
/** Which ayah words the typed text has, in order (longest common subsequence). */
function matchWords(typed: string[], words: string[]): boolean[] {
  const n = typed.length;
  const m = words.length;
  const dp = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      dp[i]![j] = sameWord(typed[i]!, words[j]!)
        ? dp[i + 1]![j + 1]! + 1
        : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
  const ok = new Array<boolean>(m).fill(false);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (sameWord(typed[i]!, words[j]!)) {
      ok[j] = true;
      i++;
      j++;
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) i++;
    else j++;
  }
  return ok;
}

function init(D: Data) {
  const ar = D.locale === "ar";
  const T = D.t;
  const num = (n: number) => (ar ? n.toLocaleString("ar-EG") : String(n));
  const plural = new Intl.PluralRules("ar");
  /** «٣ آيات»، «١١ آية»: the Arabic noun agrees with the number. */
  const ayahsAr = (n: number) => {
    const f = plural.select(n);
    return `${num(n)} ${f === "two" ? "آيتان" : f === "few" ? "آيات" : "آية"}`;
  };
  const inDaysAr = (n: number) =>
    n <= 1 ? "غدًا" : n === 2 ? "بعد يومين" : `بعد ${num(n)} ${plural.select(n) === "few" ? "أيام" : "يومًا"}`;
  const $ = <E extends Element = HTMLElement>(sel: string) => document.querySelector<E>(sel)!;
  const surahName = (s: number) => D.surahs[s - 1]?.name ?? String(s);
  const countOf = (s: number) => D.surahs[s - 1]?.count ?? 0;
  const sel = {
    surah: $<HTMLSelectElement>("[data-surah]"),
    from: $<HTMLSelectElement>("[data-from]"),
    to: $<HTMLSelectElement>("[data-to]"),
    reciter: $<HTMLSelectElement>("[data-reciter]"),
  };
  let store = load();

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
  const showTab = (tab: string) => {
    document
      .querySelectorAll("[data-tab]")
      .forEach((x) => x.setAttribute("aria-selected", String((x as HTMLElement).dataset.tab === tab)));
    document.querySelectorAll<HTMLElement>("[data-pane]").forEach((p) => (p.hidden = p.dataset.pane !== tab));
    $("[data-range]").hidden = tab === "review" || tab === "plan";
    if (tab !== "learn") stopLearn();
    if (tab === "review") renderReview();
    if (tab === "plan") renderPlan();
  };
  document
    .querySelectorAll<HTMLButtonElement>("[data-tab]")
    .forEach((b) => (b.onclick = () => showTab(b.dataset.tab!)));

  // ---------- range ----------
  const fillAyahs = (s: number, from = 1, to = Math.min(countOf(s), from + 6)) => {
    const n = countOf(s);
    for (const x of [sel.from, sel.to]) {
      x.replaceChildren(...Array.from({ length: n }, (_, i) => new Option(num(i + 1), String(i + 1))));
    }
    sel.from.value = String(Math.min(from, n));
    sel.to.value = String(Math.min(Math.max(to, from), n));
  };
  const range = () => {
    const s = Number(sel.surah.value);
    const a = Number(sel.from.value);
    const b = Number(sel.to.value);
    return { s, from: Math.min(a, b), to: Math.max(a, b) };
  };
  const setRange = (s: number, from: number, to: number) => {
    sel.surah.value = String(s);
    fillAyahs(s, from, to);
    remember();
    void prepareLearn();
  };
  const remember = () => {
    store = load();
    store.range = range();
    store.reciter = sel.reciter.value;
    save(store);
  };
  sel.surah.addEventListener("change", () => {
    fillAyahs(Number(sel.surah.value));
    remember();
    void prepareLearn();
  });
  for (const x of [sel.from, sel.to])
    x.addEventListener("change", () => {
      if (Number(sel.to.value) < Number(sel.from.value)) sel.to.value = sel.from.value;
      remember();
      void prepareLearn();
    });
  sel.reciter.addEventListener("change", () => {
    remember();
    stopLearn();
  });
  const start = store.range ?? { s: 1, from: 1, to: 7 };
  sel.surah.value = String(start.s);
  fillAyahs(start.s, start.from, start.to);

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
      const want =
        store.reciter && recs.some((r) => String(r.id) === store.reciter) ? store.reciter : "900007";
      sel.reciter.value = recs.some((r) => String(r.id) === want) ? want : String(recs[0]?.id ?? "");
    })
    .catch((e) => console.warn("[kunuz-al-mihrab] reciters unavailable", e));
  const audioUrl = (s: number) => {
    const r = recs.find((x) => String(x.id) === sel.reciter.value);
    if (!r) return null;
    const base = r.server.endsWith("/") ? r.server : `${r.server}/`;
    return `${base.replace(/^https:\/\/kunuzalmihrab\.com/, "")}${String(s).padStart(3, "0")}.mp3`;
  };

  // One audio element for the whole page (iPhone allows later plays once a tap has started it).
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
      f?.();
      return;
    }
    if (!audio.paused) raf = requestAnimationFrame(tick);
  };
  /** Plays one ayah of surah s; resolves false when it cannot be played. */
  async function playAyah(
    s: number,
    a: number,
    rate: number,
    done: () => void,
    wordTick?: (ms: number, t: Timed) => void,
  ) {
    await ready;
    const url = audioUrl(s);
    const t = (await timingOf(sel.reciter.value, s))?.find((x) => x.ayah === a);
    if (!url || !t) return false;
    if (!audio.src.endsWith(url)) audio.src = url;
    audio.playbackRate = rate;
    cancelAnimationFrame(raf);
    segEnd = t.end;
    onSegEnd = done;
    onTick = wordTick ? (ms) => wordTick(ms, t) : null;
    const seek = () => {
      audio.currentTime = t.start / 1000;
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
  const stopAudio = () => {
    onSegEnd = null;
    onTick = null;
    cancelAnimationFrame(raf);
    audio.pause();
  };

  // ---------- word rendering ----------
  const wordsOf = (text: string) => text.split(/\s+/).filter(Boolean);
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
  let learn: { s: number; ayahs: number[]; texts: string[] } | null = null;
  let pos = { i: 0, rep: 1, loop: 1 };
  let playing = false;
  let gapTimer = 0;
  async function prepareLearn() {
    stopLearn();
    const { s, from, to } = range();
    const all = await textsOf(s).catch(() => [] as string[]);
    const ayahs = Array.from({ length: to - from + 1 }, (_, i) => from + i);
    learn = { s, ayahs, texts: ayahs.map((a) => all[a - 1] ?? "") };
    pos = { i: 0, rep: 1, loop: 1 };
    renderLearn();
    showCount();
  }
  const mode = () => chip("show");
  function renderLearn() {
    if (!learn) return;
    list.replaceChildren(
      ...learn.ayahs.map((a, i) => {
        const li = document.createElement("li");
        li.dataset.i = String(i);
        const words = wordsOf(learn!.texts[i] ?? "");
        const m = mode();
        renderWords(li, words, a, (w) => (m === "hide" ? true : m === "hint" ? w > 0 : false));
        li.onclick = () => {
          pos = { i, rep: 1, loop: pos.loop };
          if (playing) void step();
          else mark();
        };
        return li;
      }),
    );
    mark();
  }
  const mark = () => {
    list
      .querySelectorAll("li")
      .forEach((li) => li.classList.toggle("is-now", Number(li.dataset.i) === pos.i));
  };
  const showCount = () => {
    if (!learn) return;
    const R = Number(chip("rep"));
    const Lp = Number(chip("loops"));
    const a = learn.ayahs[pos.i] ?? learn.ayahs[0]!;
    count.textContent = ar
      ? `${surahName(learn.s)} · الآية ${num(a)} — التكرار ${num(pos.rep)} من ${num(R)}${Lp !== 1 ? ` — الدورة ${num(pos.loop)}${Lp ? ` من ${num(Lp)}` : ""}` : ""}`
      : `${surahName(learn.s)} · ayah ${a} — repeat ${pos.rep} of ${R}${Lp !== 1 ? ` — round ${pos.loop}${Lp ? ` of ${Lp}` : ""}` : ""}`;
  };
  const wordTick = (ms: number, t: Timed) => {
    const li = list.querySelector<HTMLElement>(`li[data-i="${pos.i}"]`);
    if (!li) return;
    const w = t.words?.find(([, s0, e0]) => ms >= s0 && ms < e0)?.[0];
    li.querySelectorAll<HTMLElement>(".hz-w").forEach((x) =>
      x.classList.toggle("is-word", Number(x.dataset.i) === w),
    );
  };
  async function step() {
    if (!learn) return;
    clearTimeout(gapTimer);
    mark();
    showCount();
    const li = list.querySelector<HTMLElement>(`li[data-i="${pos.i}"]`);
    li?.scrollIntoView({ block: "center", behavior: "smooth" });
    const a = learn.ayahs[pos.i]!;
    const rate = Number(chip("speed")) || 1;
    const started = Date.now();
    const ok = await playAyah(
      learn.s,
      a,
      rate,
      () => {
        li?.querySelectorAll(".is-word").forEach((x) => x.classList.remove("is-word"));
        const gap = Number(chip("gap"));
        const wait = gap ? (Date.now() - started) * gap : 0;
        gapTimer = window.setTimeout(advance, wait);
      },
      wordTick,
    );
    if (!ok) {
      stopLearn();
      count.textContent = ar
        ? "تعذّر تشغيل التلاوة، جرّب قارئًا آخر."
        : "Could not play the recitation; try another reciter.";
    }
  }
  function advance() {
    if (!learn || !playing) return;
    const R = Number(chip("rep"));
    const Lp = Number(chip("loops"));
    pos.rep++;
    if (pos.rep > R) {
      pos.rep = 1;
      pos.i++;
      if (pos.i >= learn.ayahs.length) {
        pos.loop++;
        pos.i = 0;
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
    pos = { i: 0, rep: 1, loop: 1 };
    mark();
    store = load();
    markDay(store);
    save(store);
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
    playBtn.textContent = "▶";
    playBtn.setAttribute("aria-label", T.play ?? "");
  }
  playBtn.onclick = () => {
    if (playing) return stopLearn();
    playing = true;
    playBtn.textContent = "⏸";
    playBtn.setAttribute("aria-label", T.pause ?? "");
    void step();
  };
  $<HTMLButtonElement>("[data-prev]").onclick = () => {
    if (!learn) return;
    pos = { i: Math.max(0, pos.i - 1), rep: 1, loop: pos.loop };
    if (playing) void step();
    else {
      mark();
      showCount();
    }
  };
  $<HTMLButtonElement>("[data-next]").onclick = () => {
    if (!learn) return;
    pos = { i: Math.min(learn.ayahs.length - 1, pos.i + 1), rep: 1, loop: pos.loop };
    if (playing) void step();
    else {
      mark();
      showCount();
    }
  };
  document.querySelector("[data-group=show]")!.addEventListener("chip", renderLearn);
  for (const g of ["rep", "loops"])
    document.querySelector(`[data-group=${g}]`)!.addEventListener("chip", showCount);
  $<HTMLButtonElement>("[data-test-now]").onclick = () => {
    showTab("test");
    startTest(keysOfRange());
  };
  const keysOfRange = () => {
    const { s, from, to } = range();
    return Array.from({ length: to - from + 1 }, (_, i) => `${s}:${from + i}`);
  };

  // ---------- سمّع: test ----------
  const testBox = $("[data-test]");
  const resultBox = $("[data-result]");
  const wordsBox = $("[data-test-words]");
  const typeBox = $("[data-type-box]");
  const typeArea = $<HTMLTextAreaElement>("[data-type]");
  const typeScore = $("[data-type-score]");
  let queue: string[] = [];
  let qi = 0;
  let wrong: string[] = [];
  let right = 0;
  let current: { key: string; s: number; a: number; words: string[] } | null = null;
  async function startTest(keys: string[]) {
    stopLearn();
    queue = keys;
    qi = 0;
    wrong = [];
    right = 0;
    resultBox.hidden = true;
    testBox.hidden = false;
    await showCard();
    testBox.scrollIntoView({ block: "start", behavior: "smooth" });
  }
  async function showCard() {
    const key = queue[qi];
    if (!key) return finishTest();
    const [s, a] = key.split(":").map(Number) as [number, number];
    const all = await textsOf(s).catch(() => [] as string[]);
    const words = wordsOf(all[a - 1] ?? "");
    current = { key, s, a, words };
    const hint = $<HTMLInputElement>("[data-hint-first]").checked;
    renderWords(wordsBox, words, a, (i) => !(hint && i === 0));
    $("[data-test-ref]").textContent = `${surahName(s)} · ${ar ? `الآية ${num(a)}` : `ayah ${a}`}`;
    $("[data-test-count]").textContent = ar
      ? `${num(qi + 1)} من ${num(queue.length)}`
      : `${qi + 1} of ${queue.length}`;
    $("[data-test-bar]").style.inlineSize = `${(qi / queue.length) * 100}%`;
    const typing = chip("tmode") === "type";
    typeBox.hidden = !typing;
    $("[data-self-actions]")
      .querySelectorAll<HTMLElement>("[data-reveal-word],[data-reveal-ayah]")
      .forEach((b) => (b.hidden = typing));
    typeArea.value = "";
    typeScore.textContent = "";
  }
  $<HTMLButtonElement>("[data-reveal-word]").onclick = () =>
    wordsBox.querySelector(".is-masked")?.classList.remove("is-masked");
  $<HTMLButtonElement>("[data-reveal-ayah]").onclick = () =>
    wordsBox.querySelectorAll(".is-masked").forEach((x) => x.classList.remove("is-masked"));
  $<HTMLButtonElement>("[data-listen]").onclick = () => {
    if (!current) return;
    stopAudio();
    void playAyah(current.s, current.a, 1, () => undefined);
  };
  $<HTMLButtonElement>("[data-type-check]").onclick = () => {
    if (!current) return;
    const typed = typeArea.value.split(/\s+/).filter(Boolean);
    const ok = matchWords(typed, current.words);
    wordsBox.querySelectorAll<HTMLElement>(".hz-w").forEach((x, i) => {
      x.classList.remove("is-masked");
      x.classList.toggle("hz-ok", ok[i] === true);
      x.classList.toggle("hz-miss", ok[i] !== true);
    });
    const score = ok.filter(Boolean).length / Math.max(1, ok.length);
    typeScore.textContent = ar
      ? `${num(Math.round(score * 100))}٪ من الكلمات صحيحة${score >= 0.9 ? " — ممتاز" : ""}`
      : `${Math.round(score * 100)}% of the words right${score >= 0.9 ? " — excellent" : ""}`;
  };
  document.querySelectorAll<HTMLButtonElement>("[data-grade]").forEach(
    (b) =>
      (b.onclick = () => {
        if (!current) return;
        const ok = b.dataset.grade === "1";
        grade(current.key, ok);
        if (ok) right++;
        else wrong.push(current.key);
        stopAudio();
        qi++;
        void showCard();
      }),
  );
  function finishTest() {
    current = null;
    testBox.hidden = true;
    resultBox.hidden = false;
    const total = queue.length;
    $("[data-result-score]").textContent = ar
      ? `${num(right)} من ${num(total)} صحيحة`
      : `${right} of ${total} right`;
    const ul = $("[data-result-wrong]");
    ul.replaceChildren(
      ...wrong.map((k) => {
        const [s, a] = k.split(":").map(Number) as [number, number];
        const li = document.createElement("li");
        li.textContent = `${surahName(s)} · ${ar ? `الآية ${num(a)}` : `ayah ${a}`}`;
        return li;
      }),
    );
    $<HTMLButtonElement>("[data-retry-wrong]").hidden = wrong.length === 0;
    renderStats();
  }
  $<HTMLButtonElement>("[data-start-test]").onclick = () => void startTest(keysOfRange());
  $<HTMLButtonElement>("[data-again]").onclick = () => void startTest(queue);
  $<HTMLButtonElement>("[data-retry-wrong]").onclick = () => {
    const first = wrong[0];
    if (!first) return;
    const s = Number(first.split(":")[0]);
    const ayahs = wrong.filter((k) => Number(k.split(":")[0]) === s).map((k) => Number(k.split(":")[1]));
    showTab("learn");
    setRange(s, Math.min(...ayahs), Math.max(...ayahs));
  };

  // ---------- spaced repetition ----------
  function markDay(s: Store) {
    const d = dayNumber();
    if (!s.days.includes(d)) s.days = [...s.days, d].slice(-400);
  }
  function grade(key: string, ok: boolean) {
    store = load();
    const today = dayNumber();
    const c = store.cards[key] ?? { l: 0, d: today, t: today };
    if (ok) {
      c.l = Math.min(c.l + 1, INTERVALS.length);
      c.d = today + INTERVALS[c.l - 1]!;
    } else {
      c.l = 0;
      c.d = today + 1;
    }
    c.t = today;
    store.cards[key] = c;
    markDay(store);
    save(store);
    renderStats();
  }
  const dueKeys = () => {
    const today = dayNumber();
    return Object.entries(load().cards)
      .filter(([, c]) => c.d <= today)
      .map(([k]) => k)
      .sort((x, y) => {
        const [a1, b1] = x.split(":").map(Number) as [number, number];
        const [a2, b2] = y.split(":").map(Number) as [number, number];
        return a1 - a2 || b1 - b2;
      });
  };
  const memorizedKeys = () =>
    Object.entries(load().cards)
      .filter(([, c]) => c.l >= 1)
      .map(([k]) => k);
  function streak(days: number[]) {
    const set = new Set(days);
    let d = dayNumber();
    if (!set.has(d)) d--;
    let n = 0;
    while (set.has(d)) {
      n++;
      d--;
    }
    return n;
  }
  function renderStats() {
    const s = load();
    const due = dueKeys().length;
    $("[data-stat=memorized]").textContent = num(memorizedKeys().length);
    $("[data-stat=due]").textContent = num(due);
    $("[data-stat=streak]").textContent = num(streak(s.days));
    const badge = $("[data-due-badge]");
    badge.hidden = due === 0;
    badge.textContent = num(due);
  }

  // ---------- راجع ----------
  function renderReview() {
    const due = dueKeys();
    const summary = $("[data-review-summary]");
    const ul = $("[data-review-list]");
    const btn = $<HTMLButtonElement>("[data-start-review]");
    btn.hidden = due.length === 0;
    if (!due.length) {
      const next = Object.values(load().cards).reduce((m, c) => Math.min(m, c.d), Infinity);
      summary.textContent =
        T.dueNone +
        (Number.isFinite(next)
          ? ar
            ? ` أقرب مراجعة ${inDaysAr(next - dayNumber())}.`
            : ` The next review is in ${next - dayNumber()} day(s).`
          : "");
      ul.replaceChildren();
      return;
    }
    summary.textContent = ar
      ? `مستحق للمراجعة اليوم: ${num(due.length)} آية.`
      : `Due for review today: ${due.length} ayahs.`;
    const by = new Map<number, number[]>();
    for (const k of due) {
      const [s, a] = k.split(":").map(Number) as [number, number];
      by.set(s, [...(by.get(s) ?? []), a]);
    }
    ul.replaceChildren(
      ...[...by].map(([s, as]) => {
        const li = document.createElement("li");
        li.textContent = `${surahName(s)}: ${as.map(num).join("، ")}`;
        return li;
      }),
    );
  }
  $<HTMLButtonElement>("[data-start-review]").onclick = () => {
    const due = dueKeys();
    if (!due.length) return;
    showTab("test");
    void startTest(due);
  };

  // ---------- خطتي ----------
  const targetSel = $<HTMLSelectElement>("[data-target]");
  const targetKeys = (target: string, order: "start" | "end") => {
    const surahsIn: { s: number; from: number; to: number }[] = [];
    if (target.startsWith("j")) {
      const j = D.juz.find((x) => x.n === Number(target.slice(1)));
      if (j)
        for (let s = j.s[0]; s <= j.e[0]; s++)
          surahsIn.push({ s, from: s === j.s[0] ? j.s[1] : 1, to: s === j.e[0] ? j.e[1] : countOf(s) });
    } else {
      const s = Number(target.slice(1));
      surahsIn.push({ s, from: 1, to: countOf(s) });
    }
    if (order === "end") surahsIn.reverse();
    return surahsIn.flatMap((r) =>
      Array.from({ length: r.to - r.from + 1 }, (_, i) => `${r.s}:${r.from + i}`),
    );
  };
  const plan = (): Plan => load().plan ?? { target: "j30", perDay: 5, order: "end" };
  const savePlan = () => {
    store = load();
    store.plan = {
      target: targetSel.value,
      perDay: Number(chip("perday")) || 5,
      order: (chip("order") as Plan["order"]) || "start",
    };
    save(store);
    renderPlan();
  };
  targetSel.addEventListener("change", savePlan);
  for (const g of ["perday", "order"])
    document.querySelector(`[data-group=${g}]`)!.addEventListener("chip", savePlan);
  let todayPortion: { s: number; from: number; to: number } | null = null;
  function renderPlan() {
    const p = plan();
    targetSel.value = p.target;
    setChip("perday", String(p.perDay));
    setChip("order", p.order);
    const keys = targetKeys(p.target, p.order);
    const mem = new Set(memorizedKeys());
    const done = keys.filter((k) => mem.has(k)).length;
    const first = keys.find((k) => !mem.has(k));
    const today = $("[data-today]");
    const startBtn = $<HTMLButtonElement>("[data-start-today]");
    if (!first) {
      todayPortion = null;
      today.textContent = T.done ?? "";
      startBtn.hidden = true;
    } else {
      const [s, a] = first.split(":").map(Number) as [number, number];
      let to = a;
      while (
        to - a + 1 < p.perDay &&
        to < countOf(s) &&
        keys.includes(`${s}:${to + 1}`) &&
        !mem.has(`${s}:${to + 1}`)
      )
        to++;
      todayPortion = { s, from: a, to };
      today.textContent = ar
        ? `سورة ${surahName(s)}: ${a === to ? `الآية ${num(a)}` : `الآيات ${num(a)}–${num(to)}`}`
        : `Surah ${surahName(s)}: ${a === to ? `ayah ${a}` : `ayahs ${a}–${to}`}`;
      startBtn.hidden = false;
    }
    $("[data-target-progress]").textContent = ar
      ? `حفظت ${num(done)} من ${ayahsAr(keys.length)} في هذا المقطع (${num(Math.round((done / keys.length) * 100))}٪)، وفي القرآن كله ${num(mem.size)} من ٦٢٣٦.`
      : `${done} of ${keys.length} ayahs memorized here (${Math.round((done / keys.length) * 100)}%); ${mem.size} of 6236 in the whole Quran.`;
    $("[data-target-bar]").style.inlineSize = `${(done / Math.max(1, keys.length)) * 100}%`;
    const by = new Map<number, number>();
    for (const k of mem) {
      const s = Number(k.split(":")[0]);
      by.set(s, (by.get(s) ?? 0) + 1);
    }
    $("[data-surah-progress]").replaceChildren(
      ...[...by]
        .sort((x, y) => x[0] - y[0])
        .map(([s, n]) => {
          const li = document.createElement("li");
          const name = document.createElement("span");
          name.textContent = surahName(s);
          const c = document.createElement("span");
          c.className = "muted small";
          c.textContent = `${num(n)} / ${num(countOf(s))}`;
          const bar = document.createElement("div");
          bar.className = "hz-progress";
          const fill = document.createElement("span");
          fill.style.inlineSize = `${(n / countOf(s)) * 100}%`;
          bar.append(fill);
          li.append(name, c, bar);
          return li;
        }),
    );
  }
  $<HTMLButtonElement>("[data-start-today]").onclick = () => {
    if (!todayPortion) return;
    showTab("learn");
    setRange(todayPortion.s, todayPortion.from, todayPortion.to);
  };

  // Backup.
  $<HTMLButtonElement>("[data-export]").onclick = () => {
    const blob = new Blob([JSON.stringify(load())], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `kunuz-hifz-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  $<HTMLInputElement>("[data-import]").addEventListener("change", async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      const got = JSON.parse(await file.text()) as Store;
      if (got.v !== 1 || typeof got.cards !== "object") throw new Error("not a backup");
      store = load();
      for (const [k, c] of Object.entries(got.cards)) {
        if (!/^\d{1,3}:\d{1,3}$/.test(k) || typeof c?.l !== "number") continue;
        const mine = store.cards[k];
        if (!mine || (c.t ?? 0) > mine.t) store.cards[k] = { l: c.l, d: c.d, t: c.t };
      }
      store.days = [
        ...new Set([...store.days, ...(Array.isArray(got.days) ? got.days.filter(Number.isFinite) : [])]),
      ]
        .sort((x, y) => x - y)
        .slice(-400);
      store.plan ??= got.plan;
      save(store);
      renderStats();
      renderPlan();
      alertBox(ar ? "تم استرجاع تقدّمك." : "Your progress was restored.");
    } catch {
      alertBox(
        ar ? "هذا الملف ليس نسخة احتياطية من كنوز المحراب." : "This file is not a Kunuz Al Mihrab backup.",
      );
    }
  });
  const resetBtn = $<HTMLButtonElement>("[data-reset]");
  let armed = 0;
  resetBtn.onclick = () => {
    if (!armed) {
      resetBtn.textContent = T.resetConfirm ?? "";
      armed = window.setTimeout(() => {
        armed = 0;
        resetBtn.textContent = T.reset ?? "";
      }, 4000);
      return;
    }
    clearTimeout(armed);
    armed = 0;
    resetBtn.textContent = T.reset ?? "";
    save({ ...EMPTY });
    store = load();
    renderStats();
    renderPlan();
  };
  function alertBox(text: string) {
    const el = document.createElement("div");
    el.className = "site-toast";
    el.setAttribute("role", "status");
    el.textContent = text;
    document.body.append(el);
    setTimeout(() => el.remove(), 4000);
  }

  // Leaving the page stops the sound.
  document.addEventListener("astro:before-swap", () => stopLearn(), { once: true });

  renderStats();
  void prepareLearn();
  if (location.hash === "#review") showTab("review");
  else if (location.hash === "#plan") showTab("plan");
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
