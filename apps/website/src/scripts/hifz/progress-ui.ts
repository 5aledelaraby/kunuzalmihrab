/**
 * «تقدّمي» (hifz.astro [data-pane=progress]): figures, accuracy over the recent sessions, the
 * mistakes that keep coming back (by ayah and by word, with the reader's own voice there and the
 * reciter's), the sessions with their recordings, a recitation done with a teacher, and badges.
 */
import { BADGES } from "./badges";
import { clearAll, getBlob } from "./db";
import { byKey, dayNumber, type LogEntry, type Mistake } from "./store";
import { arCount, button, selfRated, type Ctx } from "./ui";
import { tx } from "./tx";

export function initProgress(c: Ctx) {
  const { ar, T, P } = c;
  let shown = 15;

  /** Ayahs by how often they went wrong (peeks count half). */
  function weakAyahs(limit = 10): { key: string; n: number }[] {
    const by = new Map<string, number>();
    for (const m of P.me.mistakes ?? []) by.set(m.k, (by.get(m.k) ?? 0) + (m.t === "peek" ? 0.5 : 1));
    return [...by]
      .map(([key, n]) => ({ key, n }))
      .sort((a, b) => b.n - a.n || byKey(a.key, b.key))
      .slice(0, limit);
  }

  function weakWords(limit = 10) {
    const by = new Map<string, { k: string; w: number; n: number; last: Mistake }>();
    for (const m of P.me.mistakes ?? []) {
      if (m.t === "peek") continue;
      const id = `${m.k}#${m.w}`;
      const e = by.get(id);
      if (e) e.n++;
      else by.set(id, { k: m.k, w: m.w, n: 1, last: m });
    }
    return [...by.values()].sort((a, b) => b.n - a.n || byKey(a.k, b.k) || a.w - b.w).slice(0, limit);
  }

  const ref = (key: string) => {
    const [s, a] = c.split(key);
    return ar ? `${c.surahName(s)} ${c.num(a)}` : `${c.surahName(s)} ${a}`;
  };

  /** A mistake's play buttons: the reader's clip (when kept) and the reciter's word. */
  function players(m: Mistake | { k: string; w: number; s?: string; c?: number }) {
    const out: HTMLButtonElement[] = [];
    if (m.s && m.c !== undefined) {
      const b = button(`▶ ${T.myVoice}`, "btn hz-play-mini");
      c.player(b, async () => {
        const ok = await c.playKeptClip(m.s!, m.c!);
        if (!ok) {
          b.disabled = true;
          c.say(ar ? "لم يعد هذا التسجيل محفوظًا." : tx("This recording is no longer kept."));
        }
        return ok;
      });
      out.push(b);
    }
    const sheikh = button(`▶ ${T.sheikh}`, "btn hz-play-mini");
    c.player(sheikh, () => c.playWord(m.k, m.w));
    out.push(sheikh);
    return out;
  }

  const accuracy = (e: LogEntry) =>
    e.words ? (e.okWords ?? 0) / Math.max(1, e.words) : e.total ? e.right / e.total : null;

  function kpis() {
    const log = P.me.log ?? [];
    const since = dayNumber() - 6;
    let r = 0;
    let t = 0;
    for (const e of log)
      if (e.d >= since && !selfRated(e.m)) {
        r += e.right;
        t += e.total;
      }
    const seconds = log.reduce((a, e) => a + (e.secs ?? 0), 0);
    const minutes = seconds > 0 ? Math.max(1, Math.round(seconds / 60)) : 0;
    const earned = Object.keys(P.me.badges ?? {}).length;
    const items: [string, string][] = [
      [c.num(P.memorized().length), T.kMemorized ?? ""],
      [t ? `${c.num(Math.round((r / t) * 100))}${ar ? "٪" : "%"}` : "—", T.kAccuracy ?? ""],
      [c.num(log.length), T.kSessions ?? ""],
      [c.num(minutes), T.kMinutes ?? ""],
      [c.num(P.bestStreak()), T.kBest ?? ""],
      [`${c.num(earned)}/${c.num(BADGES.length)}`, T.kBadges ?? ""],
    ];
    c.$("[data-kpis]").replaceChildren(
      ...items.map(([v, l]) => {
        const d = c.el("div");
        d.append(c.el("strong", "", v), c.el("span", "", l));
        return d;
      }),
    );
  }

  function chart() {
    const box = c.$("[data-chart]");
    const list = (P.me.log ?? [])
      .filter((e) => accuracy(e) !== null && !selfRated(e.m))
      .slice(0, 24)
      .reverse();
    if (!list.length) {
      box.replaceChildren(c.el("p", "muted", T.noSessions));
      return;
    }
    const ns = "http://www.w3.org/2000/svg";
    const W = 480;
    const H = 150;
    const top = 10;
    const bottom = 20;
    const left = 30;
    const step = (W - left) / Math.max(list.length, 8);
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", T.accuracyTitle ?? "");
    const line = (y: number, text: string) => {
      const l = document.createElementNS(ns, "line");
      l.setAttribute("class", "grid");
      l.setAttribute("x1", String(left));
      l.setAttribute("x2", String(W));
      l.setAttribute("y1", String(y));
      l.setAttribute("y2", String(y));
      const tx = document.createElementNS(ns, "text");
      tx.setAttribute("x", "0");
      tx.setAttribute("y", String(y + 4));
      tx.textContent = text;
      svg.append(l, tx);
    };
    const h = H - top - bottom;
    line(top, ar ? "١٠٠٪" : "100%");
    line(top + h / 2, ar ? "٥٠٪" : "50%");
    line(top + h, ar ? "٠٪" : "0%");
    list.forEach((e, i) => {
      const acc = accuracy(e) ?? 0;
      const bh = Math.max(2, acc * h);
      const rect = document.createElementNS(ns, "rect");
      rect.setAttribute("class", `bar${acc < 0.6 ? " low" : acc < 0.85 ? " mid" : ""}`);
      rect.setAttribute("x", String(left + i * step + step * 0.15));
      rect.setAttribute("y", String(top + h - bh));
      rect.setAttribute("width", String(step * 0.7));
      rect.setAttribute("height", String(bh));
      rect.setAttribute("rx", "2");
      const title = document.createElementNS(ns, "title");
      title.textContent = `${c.dateText(e.ts ?? e.d * 864e5, !!e.ts)} — ${e.what} — ${Math.round(acc * 100)}%`;
      rect.append(title);
      svg.append(rect);
    });
    box.replaceChildren(svg);
  }

  function mistakes() {
    const all = P.me.mistakes ?? [];
    const recent = all.filter((m) => m.d >= dayNumber() - 29);
    const wrong = recent.filter((m) => m.t === "wrong").length;
    const missing = recent.filter((m) => m.t === "missing").length;
    const peeks = recent.filter((m) => m.t === "peek").length;
    c.$("[data-mist-summary]").textContent = !all.length
      ? (T.noMistakes ?? "")
      : ar
        ? `في آخر ٣٠ يومًا — كلمات مختلفة: ${c.num(wrong)} · كلمات ناقصة: ${c.num(missing)} · لمحات: ${c.num(peeks)}`
        : tx("Last 30 days — different words: {0} · skipped words: {1} · peeks: {2}", wrong, missing, peeks);
    const ayahList = c.$("[data-weak-ayahs]");
    ayahList.replaceChildren(
      ...weakAyahs().map(({ key, n }) => {
        const li = c.el("li");
        const row = c.el("div");
        row.append(
          c.el("span", "", ref(key)),
          c.el("span", "hz-count-pill", `×${c.num(Math.ceil(n))}`),
          button(ar ? "سمّعها" : tx("Recite"), "btn hz-play-mini", () => c.startTest([key])),
          button(ar ? "احفظها" : tx("Memorize"), "btn hz-play-mini", () => {
            c.setOverride({ keys: [key], label: ref(key) });
            c.showTab("learn");
          }),
        );
        li.append(row);
        return li;
      }),
    );
    const wordList = c.$("[data-weak-words]");
    const ww = weakWords();
    wordList.replaceChildren(
      ...ww.map((x) => {
        const li = c.el("li");
        const row = c.el("div");
        const word = c.el("span", "hz-word", "…");
        word.lang = "ar";
        void c.wordsOf(x.k).then((ws) => (word.textContent = ws[x.w - 1] ?? "…"));
        row.append(
          word,
          c.el("span", "muted small", ref(x.k)),
          c.el("span", "hz-count-pill", `×${c.num(x.n)}`),
        );
        if (x.last.h)
          row.append(c.el("span", "muted small", `${ar ? "قلت" : tx("You said")}: «${x.last.h}»`));
        row.append(...players(x.last));
        li.append(row);
        return li;
      }),
    );
    for (const b of document.querySelectorAll<HTMLButtonElement>(
      "[data-practice-weak],[data-practice-weak-2]",
    ))
      b.hidden = !all.length;
  }

  function sessions() {
    const list = P.me.log ?? [];
    const ul = c.$("[data-sessions]");
    if (!list.length) {
      ul.replaceChildren(c.el("li", "muted", T.noSessions));
      c.$("[data-more-sessions]").hidden = true;
      return;
    }
    ul.replaceChildren(
      ...list.slice(0, shown).map((e) => {
        const li = c.el("li");
        const head = c.el("div", "hz-s-head");
        head.append(
          c.el("strong", "", e.what),
          c.el("span", "muted small", `${c.dateText(e.ts ?? e.d * 864e5, !!e.ts)} · ${c.modeName(e.m)}`),
        );
        const parts = [
          ar ? `الصحيح ${c.num(e.right)} من ${c.num(e.total)}` : tx("{0} of {1} right", e.right, e.total),
        ];
        if (e.words) {
          const pct = Math.round(((e.okWords ?? 0) / e.words) * 100);
          parts.push(ar ? `${c.num(pct)}٪ من الكلمات` : tx("{0}% of words", pct));
        }
        if (e.secs) parts.push(c.clock(e.secs));
        if (e.peeks) parts.push(ar ? `${c.num(e.peeks)} لمحة` : tx("{0} peeks", e.peeks));
        if (e.note) parts.push(e.note);
        li.append(head, c.el("span", "small", parts.join(" · ")));
        const actions = c.el("div", "hz-actions");
        if (e.audio && e.id) {
          const b = button(`▶ ${T.playSession}`, "btn hz-play-mini");
          c.player(b, async () => {
            const blob = await getBlob("audio", e.id!);
            if (blob) return c.playBlob(blob);
            b.disabled = true;
            c.say(ar ? "لم يعد هذا التسجيل محفوظًا." : tx("This recording is no longer kept."));
            return false;
          });
          actions.append(b);
        }
        const ms = e.id ? (P.me.mistakes ?? []).filter((m) => m.s === e.id && m.t !== "peek") : [];
        if (ms.length) {
          const det = c.el("details");
          det.append(
            c.el("summary", "", ar ? `الأخطاء (${c.num(ms.length)})` : tx("Mistakes ({0})", ms.length)),
          );
          const inner = c.el("div");
          det.addEventListener("toggle", () => {
            if (inner.childElementCount) return;
            for (const m of ms.slice().sort((a, b) => byKey(a.k, b.k) || a.w - b.w)) {
              const row = c.el("div", "hz-mistake");
              const word = c.el("span", "hz-word", "…");
              word.lang = "ar";
              void c.wordsOf(m.k).then((ws) => (word.textContent = ws[m.w - 1] ?? "…"));
              row.append(
                word,
                c.el(
                  "span",
                  "muted small",
                  `${ref(m.k)} · ${m.t === "wrong" ? (ar ? "خطأ" : tx("wrong")) : ar ? "ناقصة" : tx("missing")}${m.h ? ` · «${m.h}»` : ""}`,
                ),
                ...players(m),
              );
              inner.append(row);
            }
          });
          det.append(inner);
          actions.append(det);
        }
        if (actions.childElementCount) li.append(actions);
        return li;
      }),
    );
    c.$("[data-more-sessions]").hidden = list.length <= shown;
  }

  function badges() {
    const got = P.me.badges ?? {};
    c.$("[data-badges]").replaceChildren(
      ...BADGES.map((b) => {
        const li = c.el("li", got[b.id] ? "is-earned" : "is-locked");
        li.append(
          c.el("span", "hz-b-icon", b.icon),
          c.el("strong", "", ar ? b.ar : tx(b.en)),
          c.el(
            "span",
            "muted small",
            got[b.id] ? c.dateText(got[b.id]! * 864e5 + 432e5) : ar ? b.dAr : tx(b.dEn),
          ),
        );
        li.title = ar ? b.dAr : tx(b.dEn);
        return li;
      }),
    );
  }

  // A recitation done with a teacher.
  const extSurah = c.$<HTMLSelectElement>("[data-ext-surah]");
  const extFrom = c.$<HTMLSelectElement>("[data-ext-from]");
  const extTo = c.$<HTMLSelectElement>("[data-ext-to]");
  const fillExt = () => {
    const n = c.countOf(Number(extSurah.value));
    for (const x of [extFrom, extTo])
      x.replaceChildren(...Array.from({ length: n }, (_, i) => new Option(c.num(i + 1), String(i + 1))));
    extTo.value = String(n);
  };
  extSurah.addEventListener("change", fillExt);
  extFrom.addEventListener("change", () => {
    if (Number(extTo.value) < Number(extFrom.value)) extTo.value = extFrom.value;
  });
  extSurah.value = "1";
  fillExt();
  const extSave = c.$<HTMLButtonElement>("[data-ext-save]");
  extSave.onclick = async () => {
    // One press, one entry.
    extSave.disabled = true;
    setTimeout(() => (extSave.disabled = false), 1000);
    const s = Number(extSurah.value);
    const a = Math.min(Number(extFrom.value), Number(extTo.value));
    const b = Math.max(Number(extFrom.value), Number(extTo.value));
    const keys = c.keysBetween(s, a, s, b);
    const all = c.chip("ext") !== "some";
    const note = c.$<HTMLInputElement>("[data-ext-note]").value.trim().slice(0, 120);
    const saved = await c.saveSession({
      mode: "external",
      items: keys.map((key) => ({ key, ok: all, problems: [] })),
      note: note || undefined,
    });
    c.$<HTMLInputElement>("[data-ext-note]").value = "";
    c.say(ar ? "تم تسجيل التسميع." : tx("Recitation logged."));
    if (saved.badges.length) c.showResult({ mode: "external", items: [] }, saved);
    render();
  };

  c.$<HTMLButtonElement>("[data-more-sessions]").onclick = () => {
    shown += 15;
    sessions();
  };
  let armed = 0;
  let since = 0;
  const clearBtn = c.$<HTMLButtonElement>("[data-clear-audio]");
  clearBtn.onclick = async () => {
    // A fast double press is one press, not a confirmation.
    if (armed && Date.now() - since < 600) return;
    since = Date.now();
    if (!armed) {
      clearBtn.textContent = T.resetConfirm ?? "";
      armed = window.setTimeout(() => {
        armed = 0;
        clearBtn.textContent = T.clearAudio ?? "";
      }, 4000);
      return;
    }
    clearTimeout(armed);
    armed = 0;
    clearBtn.textContent = T.clearAudio ?? "";
    await clearAll();
    P.reload();
    for (const st of Object.values(P.root.students)) {
      for (const e of st.log ?? []) e.audio = false;
      for (const m of st.mistakes ?? []) delete m.c;
    }
    P.save();
    c.say(ar ? "حُذفت التسجيلات المحفوظة." : tx("The kept recordings were deleted."));
    render();
  };
  const practice = () => {
    const keys = weakAyahs(10)
      .map((x) => x.key)
      .sort(byKey);
    if (keys.length) c.startTest(keys);
  };
  for (const b of document.querySelectorAll<HTMLButtonElement>("[data-practice-weak],[data-practice-weak-2]"))
    b.onclick = practice;

  /** Each surah as a square, filled as far as its ayahs are memorized; a tap opens it to memorize. */
  function hifzMap() {
    const box = c.$("[data-hifz-map]");
    const known = new Map<number, number>();
    for (const k of P.memorized()) {
      const s = c.split(k)[0];
      known.set(s, (known.get(s) ?? 0) + 1);
    }
    let total = 0;
    let all = 0;
    let whole = 0;
    const cells: HTMLElement[] = [];
    for (let s = 1; s <= 114; s++) {
      const n = c.countOf(s);
      const k = Math.min(n, known.get(s) ?? 0);
      total += k;
      all += n;
      if (n && k === n) whole++;
      const pct = n ? k / n : 0;
      const cell = button(c.num(s), `hz-map-cell${k === n && n ? " is-full" : ""}`);
      cell.style.setProperty("--fill", `${Math.round(pct * 100)}%`);
      cell.title = ar
        ? `${c.surahName(s)}: ${c.num(k)} من ${c.num(n)}`
        : tx("{0}: {1} of {2}", c.surahName(s), k, n);
      cell.setAttribute("aria-label", cell.title);
      cell.onclick = () => {
        document.querySelector<HTMLButtonElement>('[data-group="rkind"] [data-v="ayahs"]')?.click();
        const sel = c.$<HTMLSelectElement>("[data-surah]");
        sel.value = String(s);
        sel.dispatchEvent(new Event("change"));
        c.showTab("learn");
        window.scrollTo({ top: 0, behavior: "smooth" });
      };
      cells.push(cell);
    }
    box.replaceChildren(...cells);
    const pct = all ? Math.round((total / all) * 1000) / 10 : 0;
    c.$("[data-map-summary]").textContent = ar
      ? `حفظت ${c.num(total)} آية من ${c.num(all)} (${c.num(pct)}٪) · ${c.num(whole)} سورة كاملة. اضغط سورة لتحفظها.`
      : tx(
          "{0} of {1} ayahs memorized ({2}%) · {3} whole surahs. Tap a surah to memorize it.",
          total,
          all,
          pct,
          whole,
        );
  }

  /** The last 18 weeks, a square a day, darker the more was recited. */
  function heatmap() {
    const box = c.$("[data-heatmap]");
    const by = new Map<number, { n: number; secs: number }>();
    for (const e of P.me.log ?? []) {
      const x = by.get(e.d) ?? { n: 0, secs: 0 };
      x.n++;
      x.secs += e.secs ?? 0;
      by.set(e.d, x);
    }
    for (const d of P.me.days ?? []) if (!by.has(d)) by.set(d, { n: 1, secs: 0 });
    const today = dayNumber();
    // Weeks start on Saturday; the last column ends today.
    const weekday = (new Date().getDay() + 1) % 7;
    const first = today - 17 * 7 - weekday;
    const cells: HTMLElement[] = [];
    let active = 0;
    const fmt = new Intl.DateTimeFormat(ar ? "ar-EG" : tx("en"), {
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    });
    for (let d = first; d <= today; d++) {
      const x = by.get(d);
      const score = x ? x.n + x.secs / 300 : 0;
      const level = !x ? 0 : score < 1.5 ? 1 : score < 3 ? 2 : score < 6 ? 3 : 4;
      if (x) active++;
      const cell = c.el("span", "hz-heat-cell");
      cell.dataset.l = String(level);
      const date = fmt.format(new Date(d * 86400000));
      cell.title = x
        ? ar
          ? `${date}: ${arCount(x.n, c.num, ["جلسة واحدة", "جلستان", "جلسات", "جلسة"])}${x.secs ? `، ${c.num(Math.round(x.secs / 60))} د` : ""}`
          : tx(
              x.secs ? "{0}: {1} sessions, {2} min" : "{0}: {1} sessions",
              date,
              x.n,
              Math.round(x.secs / 60),
            )
        : date;
      cells.push(cell);
    }
    box.replaceChildren(...cells);
    c.$("[data-heat-summary]").textContent = ar
      ? active
        ? `نشطت ${arCount(active, c.num, ["يومًا واحدًا", "يومين", "أيام", "يومًا"])} في آخر ١٨ أسبوعًا.`
        : "لا نشاط في آخر ١٨ أسبوعًا بعد."
      : tx("Active on {0} days in the last 18 weeks.", active);
  }

  function render() {
    P.reload();
    kpis();
    hifzMap();
    heatmap();
    chart();
    mistakes();
    sessions();
    badges();
  }

  return { render, weakAyahs, practice, ref };
}

export type ProgressUI = ReturnType<typeof initProgress>;
