/** Adhkar counters and the digital tasbih; counts are kept per day on this device. */
import { uiNumber } from "../../lib/ui-text";

/** The day where the visitor is (the clock of their phone), so the counts start again at their midnight. */
const today = () => new Date().toLocaleDateString("en-CA");
const readJson = <T>(key: string, fallback: T): T => {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? "null") as T | null) ?? fallback;
  } catch {
    return fallback;
  }
};
const writeJson = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // counting still works for this visit
  }
};

function adhkar() {
  const key = `kunuz:v1:adhkar:${today()}`;
  const counts = readJson<Record<string, number>>(key, {});
  document.querySelectorAll<HTMLButtonElement>("[data-dhikr]").forEach((btn) => {
    const id = btn.dataset.dhikr ?? "";
    const max = Number(btn.dataset.max);
    const n = btn.querySelector<HTMLElement>("[data-n]");
    const paint = () => {
      const v = counts[id] ?? 0;
      if (n) n.textContent = uiNumber(v);
      btn.toggleAttribute("data-done", v >= max);
    };
    paint();
    btn.onclick = () => {
      const v = counts[id] ?? 0;
      if (v >= max) return;
      counts[id] = v + 1;
      writeJson(key, counts);
      navigator.vibrate?.(10);
      paint();
    };
  });
}

function tasbih() {
  const box = document.querySelector<HTMLElement>("[data-tasbih]");
  if (!box) return;
  const key = `kunuz:v1:tasbih:${today()}`;
  const state = readJson(key, { cycle: 0, total: 0, phrase: "سُبْحَانَ اللَّهِ", target: 33 });
  const phrase = box.querySelector<HTMLSelectElement>("[data-phrase]")!;
  const target = box.querySelector<HTMLSelectElement>("[data-target]")!;
  const current = box.querySelector<HTMLElement>("[data-current]")!;
  const count = box.querySelector<HTMLElement>("[data-count]")!;
  const stats = box.querySelector<HTMLElement>("[data-stats]")!;
  phrase.value = state.phrase;
  target.value = String(state.target);
  const render = () => {
    current.textContent = state.phrase;
    count.textContent = uiNumber(state.cycle);
    stats.textContent = `${state.target ? `${uiNumber(state.cycle)} / ${uiNumber(state.target)} · ` : ""}${stats.dataset.today}: ${uiNumber(state.total)}`;
    writeJson(key, state);
  };
  box.querySelector<HTMLButtonElement>("[data-tap]")!.onclick = () => {
    state.cycle = state.target > 0 && state.cycle >= state.target ? 1 : state.cycle + 1;
    state.total += 1;
    navigator.vibrate?.(state.target > 0 && state.cycle === state.target ? [30, 40, 30] : 12);
    render();
  };
  phrase.onchange = () => {
    state.phrase = phrase.value;
    state.cycle = 0;
    render();
  };
  target.onchange = () => {
    state.target = Number(target.value);
    state.cycle = 0;
    render();
  };
  box.querySelector<HTMLButtonElement>("[data-reset]")!.onclick = () => {
    state.cycle = 0;
    render();
  };
  render();
}

document.addEventListener("astro:page-load", () => {
  adhkar();
  tasbih();
});

export {};
