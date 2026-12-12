/**
 * «خطتي» (hifz.astro [data-pane=plan]): several goals (a juz or a surah, a daily amount of ayahs or
 * pages, an order, an optional date), each with its progress, pace and today's portion; a daily
 * reminder added to the phone's calendar (an .ics file); overall progress; a printable report.
 */
import { dayNumber, type Goal } from "./store";
import { button, type Ctx } from "./ui";
import { tx } from "./tx";

export function initPlan(c: Ctx, targetKeys: (target: string, order: "start" | "end") => string[]) {
  const { ar, T, P } = c;
  const targetSel = c.$<HTMLSelectElement>("[data-target]");
  const form = c.$<HTMLDetailsElement>("[data-goal-new]");

  const targetName = (t: string) =>
    t.startsWith("j")
      ? `${ar ? "الجزء" : tx("Juz")} ${c.num(Number(t.slice(1)))}`
      : `${ar ? "سورة" : tx("Surah")} ${c.surahName(Number(t.slice(1)))}`;

  const amounts = (unit: string) => (unit === "page" ? ["1", "2"] : ["3", "5", "10", "15", "20"]);
  const amountText = (unit: string, x: number) =>
    unit === "page"
      ? ar
        ? x === 1
          ? "صفحة واحدة"
          : "صفحتان"
        : x === 1
          ? tx("1 page")
          : tx("{0} pages", x)
      : ar
        ? c.ayahsAr(x)
        : tx("{0} ayahs", x);
  const fillAmounts = (unit: string, value: number) => {
    const list = amounts(unit);
    const v = list.includes(String(value)) ? String(value) : list[unit === "page" ? 0 : 1]!;
    c.$("[data-group=amount]").replaceChildren(
      ...list.map((x) => {
        const b = button(amountText(unit, Number(x)), "hz-chip");
        b.dataset.v = x;
        b.setAttribute("aria-pressed", String(x === v));
        return b;
      }),
    );
  };
  c.onChip("unit", () => fillAmounts(c.chip("unit"), c.chip("unit") === "page" ? 1 : 5));
  fillAmounts("ayah", 5);

  /** Today's new portion of a goal: the next ayahs (or pages) not memorized yet, in its order. */
  function portion(g: Goal, keys: string[], mem: Set<string>): { keys: string[]; what: string } | null {
    const first = keys.find((k) => !mem.has(k));
    if (!first) return null;
    const inTarget = new Set(keys);
    if (g.unit === "page") {
      const pages: number[] = [];
      for (const k of keys.slice(keys.indexOf(first))) {
        const pg = c.pageOfKey(k);
        if (!pages.includes(pg) && c.keysOfPage(pg).some((x) => inTarget.has(x) && !mem.has(x)))
          pages.push(pg);
        if (pages.length >= g.amount) break;
      }
      const ks = pages.flatMap((pg) => c.keysOfPage(pg).filter((x) => inTarget.has(x)));
      const head = ar ? (pages.length > 1 ? "الصفحتان" : "الصفحة") : tx(pages.length > 1 ? "Pages" : "Page");
      return { keys: ks, what: `${head} ${pages.map(c.num).join(ar ? " و" : " & ")} — ${c.label(ks)}` };
    }
    const [s, a] = c.split(first);
    let to = a;
    while (
      to - a + 1 < g.amount &&
      to < c.countOf(s) &&
      inTarget.has(`${s}:${to + 1}`) &&
      !mem.has(`${s}:${to + 1}`)
    )
      to++;
    const ks = c.keysBetween(s, a, s, to);
    return { keys: ks, what: c.label(ks) };
  }

  const daysUntil = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
    return Math.floor(Date.UTC(y, m - 1, d) / 864e5) - dayNumber();
  };

  function goalCard(g: Goal, goals: Goal[]) {
    const keys = targetKeys(g.target, g.order);
    const mem = new Set(P.memorized());
    const done = keys.filter((k) => mem.has(k)).length;
    const left = keys.length - done;
    const card = c.el("div", "card hz-goal");
    const head = c.el("div", "hz-goal-head");
    const remove = button(T.removeGoal ?? "", "btn hz-wrong hz-play-mini");
    let armed = 0;
    remove.onclick = () => {
      if (!armed) {
        remove.textContent = T.resetConfirm ?? "";
        armed = window.setTimeout(() => {
          armed = 0;
          remove.textContent = T.removeGoal ?? "";
        }, 4000);
        return;
      }
      clearTimeout(armed);
      P.saveGoals(goals.filter((x) => x.id !== g.id));
      render();
    };
    const meta = [
      `${amountText(g.unit, g.amount)} ${ar ? "يوميًا" : tx("a day")}`,
      g.order === "end" ? (ar ? "من آخره" : tx("from the end")) : ar ? "من أوله" : tx("from the start"),
    ];
    if (g.until) meta.push(`${ar ? "حتى" : tx("by")} ${c.dateText(Date.parse(`${g.until}T12:00:00Z`))}`);
    head.append(
      c.el("strong", "", targetName(g.target)),
      c.el("span", "muted small", meta.join(" · ")),
      remove,
    );
    const bar = c.el("div", "hz-progress");
    const fill = c.el("span");
    fill.style.inlineSize = `${(done / Math.max(1, keys.length)) * 100}%`;
    bar.append(fill);
    const pct = Math.round((done / Math.max(1, keys.length)) * 100);
    const lines: string[] = [
      ar
        ? `حفظت ${c.num(done)} من ${c.ayahsAr(keys.length, true)} (${c.num(pct)}٪).`
        : tx("{0} of {1} ayahs memorized ({2}%).", done, keys.length, pct),
    ];
    if (left) {
      const perDay =
        g.unit === "page"
          ? (() => {
              const pages = new Set(keys.filter((k) => !mem.has(k)).map((k) => c.pageOfKey(k)));
              return Math.ceil(pages.size / g.amount);
            })()
          : Math.ceil(left / g.amount);
      const daysAr = (n: number) =>
        n === 2 ? "يومين" : n >= 3 && n <= 10 ? `${c.num(n)} أيام` : `${c.num(n)} يومًا`;
      lines.push(
        perDay <= 1
          ? ar
            ? "بهذا المقدار تتمّه اليوم."
            : tx("At this pace you finish today.")
          : ar
            ? `بهذا المقدار تتمّه في نحو ${daysAr(perDay)}.`
            : tx("At this pace you finish in about {0} days.", perDay),
      );
      if (g.until) {
        const dl = daysUntil(g.until);
        if (dl <= 0) lines.push(ar ? "انتهى الموعد الذي حدّدته." : tx("The date you set has passed."));
        else {
          const need = Math.ceil(left / dl);
          lines.push(
            ar
              ? `لتتمّه في موعدك تحتاج ${c.ayahsAr(need)} يوميًا تقريبًا.`
              : tx("To finish on time you need about {0} ayahs a day.", need),
          );
        }
      }
    }
    const info = c.el("p", "muted small", lines.join(" "));
    card.append(head, bar, info);
    const today = portion(g, keys, mem);
    const p = c.el("p", "hz-goal-today");
    if (!today) p.append(c.el("strong", "", T.done ?? ""));
    else {
      p.append(c.el("strong", "", `${T.portion}:`), c.el("span", "", today.what));
      p.append(
        button(`▶ ${T.startToday ?? ""}`, "btn btn-primary hz-play-mini", () => {
          c.setOverride({ keys: today.keys, label: `${T.portion}: ${today.what}` });
          c.showTab("learn");
        }),
        button(ar ? "سمّعه" : tx("Recite it"), "btn hz-play-mini", () => c.startTest(today.keys)),
      );
    }
    card.append(p);
    return card;
  }

  function overall() {
    const mem = P.memorized();
    const pct = Math.round((mem.length / 6236) * 100);
    c.$("[data-target-progress]").textContent = ar
      ? `${P.name}: حفظ ${c.num(mem.length)} من ٦٢٣٦ آية (${c.num(pct)}٪).`
      : tx("{0}: {1} of 6236 ayahs memorized ({2}%).", P.name, mem.length, pct);
    c.$("[data-target-bar]").style.inlineSize = `${(mem.length / 6236) * 100}%`;
    const by = new Map<number, number>();
    for (const k of mem) by.set(c.split(k)[0], (by.get(c.split(k)[0]) ?? 0) + 1);
    c.$("[data-surah-progress]").replaceChildren(
      ...[...by]
        .sort((x, y) => x[0] - y[0])
        .map(([s, n]) => {
          const li = c.el("li");
          const bar = c.el("div", "hz-progress");
          const fill = c.el("span");
          fill.style.inlineSize = `${(n / c.countOf(s)) * 100}%`;
          bar.append(fill);
          li.append(
            c.el("span", "", c.surahName(s)),
            c.el("span", "muted small", `${c.num(n)} / ${c.num(c.countOf(s))}`),
            bar,
          );
          return li;
        }),
    );
  }

  function render() {
    P.reload();
    const goals = P.goals();
    const box = c.$("[data-goals]");
    box.replaceChildren(
      ...(goals.length ? goals.map((g) => goalCard(g, goals)) : [c.el("p", "muted", T.noGoals)]),
    );
    form.open = !goals.length;
    const t = P.me.reminder;
    if (t) c.$<HTMLInputElement>("[data-reminder-time]").value = t;
    overall();
  }

  c.$<HTMLButtonElement>("[data-add-goal]").onclick = () => {
    const goals = P.goals();
    const until = c.$<HTMLInputElement>("[data-until]").value;
    const g: Goal = {
      id: `g${Date.now().toString(36)}`,
      target: targetSel.value,
      unit: c.chip("unit") === "page" ? "page" : "ayah",
      amount: Number(c.chip("amount")) || (c.chip("unit") === "page" ? 1 : 5),
      order: c.chip("order") === "start" ? "start" : "end",
      ...(/^\d{4}-\d{2}-\d{2}$/.test(until) ? { until } : {}),
      created: dayNumber(),
    };
    P.saveGoals([...goals, g]);
    c.$<HTMLInputElement>("[data-until]").value = "";
    render();
    c.say(ar ? "أُضيف الهدف." : tx("Goal added."));
  };

  // A daily reminder as a calendar event (works with the phone's own calendar, no account).
  c.$<HTMLButtonElement>("[data-reminder-add]").onclick = () => {
    const time = c.$<HTMLInputElement>("[data-reminder-time]").value || "17:00";
    P.update((s) => {
      s.reminder = time;
    });
    const [hh, mm] = time.split(":").map((x) => x.padStart(2, "0")) as [string, string];
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const ymd = `${start.getFullYear()}${String(start.getMonth() + 1).padStart(2, "0")}${String(start.getDate()).padStart(2, "0")}`;
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    const url = `${location.origin}/${c.locale}/hifz`;
    const title = ar ? "وِرد الحفظ — كنوز المحراب" : tx("Memorization — Kunuz Al Mihrab");
    const desc = ar
      ? `حان وقت وِرد الحفظ والمراجعة: ${url}`
      : tx("Time for your memorization and review: {0}", url);
    const enc = new TextEncoder();
    // Lines longer than 75 bytes are folded (RFC 5545), never inside a character.
    const fold = (line: string) => {
      const out: string[] = [];
      let cur = "";
      for (const ch of line) {
        if (enc.encode(cur + ch).length > (out.length ? 74 : 75)) {
          out.push(cur);
          cur = ch;
        } else cur += ch;
      }
      out.push(cur);
      return out.join("\r\n ");
    };
    const esc = (t: string) => t.replace(/[\\;,]/g, (m) => `\\${m}`);
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Kunuz Al Mihrab//Hifz//AR",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `UID:hifz-${Date.now().toString(36)}@kunuzalmihrab.com`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${ymd}T${hh}${mm}00`,
      "DURATION:PT20M",
      "RRULE:FREQ=DAILY",
      `SUMMARY:${esc(title)}`,
      `DESCRIPTION:${esc(desc)}`,
      `URL:${url}`,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${esc(title)}`,
      "TRIGGER:PT0M",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
    ]
      .map(fold)
      .join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    a.download = "kunuz-hifz-reminder.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };

  // Printable report of the current student.
  c.$<HTMLButtonElement>("[data-print]").onclick = () => {
    const area = c.$("[data-print-area]");
    const mem = P.memorized();
    const by = new Map<number, number>();
    for (const k of mem) by.set(c.split(k)[0], (by.get(c.split(k)[0]) ?? 0) + 1);
    const table = c.el("table");
    const head = c.el("tr");
    head.append(
      c.el("th", "", ar ? "السورة" : tx("Surah")),
      c.el("th", "", ar ? "المحفوظ" : tx("Memorized")),
      c.el("th", "", ar ? "عدد الآيات" : tx("Ayahs")),
    );
    table.append(head);
    for (const [s, n] of [...by].sort((x, y) => x[0] - y[0])) {
      const tr = c.el("tr");
      tr.append(
        c.el("td", "", c.surahName(s)),
        c.el("td", "", c.num(n)),
        c.el("td", "", c.num(c.countOf(s))),
      );
      table.append(tr);
    }
    const log = c.el("table");
    const lh = c.el("tr");
    lh.append(
      c.el("th", "", ar ? "التاريخ" : tx("Date")),
      c.el("th", "", ar ? "المقطع" : tx("Passage")),
      c.el("th", "", ar ? "النتيجة" : tx("Result")),
      c.el("th", "", ar ? "الطريقة" : tx("How")),
    );
    log.append(lh);
    for (const e of (P.me.log ?? []).slice(0, 30)) {
      const tr = c.el("tr");
      tr.append(
        c.el("td", "", c.dateText(e.ts ?? e.d * 864e5, false)),
        c.el("td", "", e.what),
        c.el("td", "", `${c.num(e.right)}/${c.num(e.total)}`),
        c.el("td", "", c.modeName(e.m)),
      );
      log.append(tr);
    }
    const weak = new Map<string, number>();
    for (const m of P.me.mistakes ?? []) if (m.t !== "peek") weak.set(m.k, (weak.get(m.k) ?? 0) + 1);
    const weakList = c.el("p", "", "");
    weakList.textContent = [...weak]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([k, n]) => {
        const [s, a] = c.split(k);
        return `${c.surahName(s)} ${c.num(a)} (×${c.num(n)})`;
      })
      .join(ar ? "، " : ", ");
    area.replaceChildren(
      c.el("h1", "", ar ? "تقرير الحفظ — كنوز المحراب" : tx("Memorization report — Kunuz Al Mihrab")),
      c.el("p", "", `${T.student}: ${P.name} · ${c.dateText(Date.now())}`),
      c.el(
        "p",
        "",
        ar
          ? `المحفوظ: ${c.ayahsAr(mem.length)} من ٦٢٣٦ · للمراجعة اليوم: ${c.num(P.due().length)} · أيام متتالية: ${c.num(P.streak())}`
          : tx(
              "Memorized: {0} of 6236 ayahs · Due today: {1} · Day streak: {2}",
              mem.length,
              P.due().length,
              P.streak(),
            ),
      ),
      c.el("h2", "", ar ? "المحفوظ حسب السورة" : tx("By surah")),
      table,
      c.el("h2", "", ar ? "أكثر الآيات خطأً" : tx("Ayahs most often wrong")),
      weakList,
      c.el("h2", "", ar ? "آخر التسميعات" : tx("Recent recitations")),
      log,
    );
    area.dir = document.documentElement.dir;
    window.print();
  };

  return { render, targetName };
}

export type PlanUI = ReturnType<typeof initPlan>;
