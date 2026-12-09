/**
 * Memorization mode (like quran.com's repeat settings): play a range of ayahs of the open surah,
 * repeat each ayah N times, repeat the whole range M times (or endlessly), with an optional pause
 * between repeats. Uses the ayah timing of the chosen recitation (/audio-timing/…) and drives the
 * site player through the "kunuz:play-ayah" and "kunuz:control" events.
 */
export {};

interface TimedAyah {
  ayah: number;
  start: number;
  end: number;
}
interface AudioTime {
  recitationId: number;
  surah: number;
  ms: number;
}
interface Plan {
  surah: number;
  from: number;
  to: number;
  each: number;
  range: number; // 0 = endless
  gapMs: number;
  current: number;
  eachDone: number;
  rangeDone: number;
  timing: TimedAyah[] | null;
  waiting: boolean;
  started: boolean;
}

let plan: Plan | null = null;
const EARLY_MS = 120; // act slightly before the ayah's end so the next ayah isn't heard

const control = (action: "seek" | "pause" | "play", ms?: number) =>
  window.dispatchEvent(new CustomEvent("kunuz:control", { detail: { action, ms } }));

function form(): HTMLFormElement | null {
  return document.querySelector<HTMLFormElement>("[data-memo-form]");
}
function status(kind: "running" | "done" | "noTiming" | "bad" | "", extra = "") {
  const el = form()?.querySelector<HTMLElement>("[data-memo-status]");
  if (!el) return;
  const text = kind === "" ? "" : (el.dataset[kind === "noTiming" ? "noTiming" : kind] ?? "");
  el.textContent = extra ? `${text} ${extra}` : text;
}
function setRunning(on: boolean) {
  const f = form();
  f?.querySelector<HTMLElement>("[data-memo-stop]")?.toggleAttribute("hidden", !on);
  document.querySelector("[data-memo]")?.classList.toggle("is-active", on);
}
function stop(kind: "done" | "" = "") {
  plan = null;
  setRunning(false);
  status(kind);
}

function progress(p: Plan): string {
  const ar = document.documentElement.lang === "ar";
  const n = (v: number) => v.toLocaleString(ar ? "ar-EG" : "en");
  const rounds = p.range === 0 ? "∞" : n(p.range);
  return ar
    ? `— الآية ${n(p.current)} (${n(p.eachDone + 1)}/${n(p.each)}) · الجولة ${n(p.rangeDone + 1)}/${rounds}`
    : `— ayah ${n(p.current)} (${n(p.eachDone + 1)}/${n(p.each)}) · round ${n(p.rangeDone + 1)}/${rounds}`;
}

function jump(p: Plan, ayah: number) {
  const at = p.timing?.find((x) => x.ayah === ayah)?.start;
  if (at === undefined) return;
  const go = () => {
    control("seek", at);
    control("play");
    p.waiting = false;
  };
  if (p.gapMs > 0) {
    p.waiting = true;
    control("pause");
    window.setTimeout(() => plan === p && go(), p.gapMs);
  } else go();
}

window.addEventListener("kunuz:audio-time", (e) => {
  const d = (e as CustomEvent<AudioTime | null>).detail;
  const p = plan;
  if (!p || p.waiting) return;
  if (!d || d.surah !== p.surah) {
    // Player closed or moved to another surah: the plan ends.
    if (p.started) stop();
    return;
  }
  if (!p.timing) {
    if (p.started) return;
    p.started = true;
    void fetch(`/audio-timing/${d.recitationId}/${d.surah}.json`)
      .then((r) => (r.ok ? (r.json() as Promise<{ ayahs: TimedAyah[] }>) : null))
      .then((b) => {
        if (plan !== p) return;
        if (!b?.ayahs?.length) {
          control("pause");
          plan = null;
          setRunning(false);
          status("noTiming");
          return;
        }
        p.timing = b.ayahs;
      })
      .catch(() => plan === p && (stop(), status("noTiming")));
    return;
  }
  const cur = p.timing.find((x) => x.ayah === p.current);
  if (!cur) return;
  // The reader moved the position by hand: follow them if they stay inside the range.
  if (d.ms < cur.start - 1500 || d.ms > cur.end + 1500) {
    const inside = p.timing.find(
      (x) => x.ayah >= p.from && x.ayah <= p.to && d.ms >= x.start && d.ms < x.end,
    );
    if (inside && inside.ayah !== p.current) {
      p.current = inside.ayah;
      p.eachDone = 0;
    }
    return;
  }
  status("running", progress(p));
  // The surah's last ayah ends with the file: act earlier so the player doesn't move on.
  const isLast = cur === p.timing[p.timing.length - 1];
  if (d.ms < cur.end - (isLast ? 700 : EARLY_MS)) return;
  // End of the current ayah.
  if (p.eachDone + 1 < p.each) {
    p.eachDone += 1;
    jump(p, p.current);
    return;
  }
  p.eachDone = 0;
  if (p.current < p.to) {
    p.current += 1;
    if (p.gapMs > 0) jump(p, p.current);
    return;
  }
  p.rangeDone += 1;
  if (p.range !== 0 && p.rangeDone >= p.range) {
    control("pause");
    stop("done");
    return;
  }
  p.current = p.from;
  jump(p, p.from);
});

document.addEventListener("submit", (e) => {
  const f = (e.target as Element | null)?.closest<HTMLFormElement>("[data-memo-form]");
  if (!f) return;
  e.preventDefault();
  const box = f.closest<HTMLElement>("[data-memo]");
  const surah = Number(box?.dataset.surah);
  const count = Number(box?.dataset.count);
  const v = (name: string) => Number((f.elements.namedItem(name) as HTMLInputElement | null)?.value);
  const from = v("from");
  const to = v("to");
  if (!surah || !Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to > count || from > to) {
    status("bad");
    return;
  }
  plan = {
    surah,
    from,
    to,
    each: Math.max(1, v("each") || 1),
    range: Math.max(0, v("range") || 0),
    gapMs: Math.max(0, v("gap") || 0) * 1000,
    current: from,
    eachDone: 0,
    rangeDone: 0,
    timing: null,
    waiting: false,
    started: false,
  };
  try {
    localStorage.setItem(
      "kunuz:v1:memo",
      JSON.stringify({ each: plan.each, range: plan.range, gap: plan.gapMs / 1000 }),
    );
  } catch {
    // remembered for this visit only
  }
  setRunning(true);
  status("running");
  box?.removeAttribute("open");
  window.dispatchEvent(new CustomEvent("kunuz:play-ayah", { detail: { surah, ayah: from } }));
});

document.addEventListener("click", (e) => {
  if (!(e.target as Element | null)?.closest("[data-memo-stop]")) return;
  control("pause");
  stop();
});

// Restore the last repeat settings and drop any running plan on navigation.
document.addEventListener("astro:page-load", () => {
  const here = Number(document.querySelector<HTMLElement>("[data-memo]")?.dataset.surah);
  if (plan && plan.surah !== here) plan = null;
  const f = form();
  if (plan) setRunning(true);
  if (!f) return;
  try {
    const saved = JSON.parse(localStorage.getItem("kunuz:v1:memo") ?? "null") as {
      each?: number;
      range?: number;
      gap?: number;
    } | null;
    if (!saved || plan) return;
    for (const [name, value] of [
      ["each", saved.each],
      ["range", saved.range],
      ["gap", saved.gap],
    ] as const) {
      const el = f.elements.namedItem(name) as HTMLSelectElement | null;
      if (el && value !== undefined && [...el.options].some((o) => o.value === String(value)))
        el.value = String(value);
    }
  } catch {
    // ignore
  }
});
