/**
 * Memorization progress, kept on this device (localStorage kunuz:v1:hifz). Several students can
 * share one device (a halaqa's tablet): each has their own cards, days, plan and log.
 *
 * Spaced repetition: a right answer schedules the next review 1, 2, 4, 7, 15, 30, 60, then 120 days
 * later; a mistake brings the ayah back the next day.
 */
import { KEYS, read, write } from "../../lib/storage";

export const INTERVALS = [1, 2, 4, 7, 15, 30, 60, 120];

export interface CardState {
  /** 0 after a mistake, then one more for each right answer. */
  l: number;
  /** Day number when it is due again. */
  d: number;
  /** Day number of the last answer. */
  t: number;
}
export interface Plan {
  target: string;
  unit: "ayah" | "page";
  amount: number;
  order: "start" | "end";
}
export interface Range {
  kind: "ayahs" | "page";
  s: number;
  from: number;
  to: number;
  p: number;
}
export interface LogEntry {
  /** Day number. */
  d: number;
  /** How: live, voice, self, type, external (with a teacher). */
  m: string;
  /** What was recited, as a short label. */
  what: string;
  /** Ayahs right, of those recited. */
  right: number;
  total: number;
  /** A session's id (its recording and the clips of its mistakes are kept under it). */
  id?: string;
  /** When it ended (ms). */
  ts?: number;
  /** Seconds recited. */
  secs?: number;
  /** Words recited, right, wrong and missing. */
  words?: number;
  okWords?: number;
  wrong?: number;
  missing?: number;
  peeks?: number;
  /** Its recording is kept on this device. */
  audio?: boolean;
  /** The first and last ayah. */
  keys?: [string, string];
  note?: string;
}
/** A mistaken word of an ayah. */
export interface Mistake {
  /** The ayah ("2:255"). */
  k: string;
  /** The word's position in the ayah (from 1). */
  w: number;
  /** wrong: something else was said; missing: skipped; peek: shown before it was recited. */
  t: "wrong" | "missing" | "peek";
  /** What was heard instead. */
  h?: string;
  /** Day number. */
  d: number;
  /** The session; its clip is kept under `${s}:${c}`. */
  s?: string;
  c?: number;
}
export interface Goal {
  id: string;
  /** j30 (a juz) or s18 (a surah). */
  target: string;
  unit: "ayah" | "page";
  amount: number;
  order: "start" | "end";
  /** Optional date to finish by (YYYY-MM-DD). */
  until?: string;
  created: number;
}
export interface Student {
  cards: Record<string, CardState>;
  days: number[];
  plan?: Plan;
  range?: Range;
  reciter?: string;
  log?: LogEntry[];
  mistakes?: Mistake[];
  goals?: Goal[];
  /** Badges earned: id → day number. */
  badges?: Record<string, number>;
  /** Daily reminder time (HH:MM). */
  reminder?: string;
}

export const LOG_MAX = 300;
export const MISTAKES_MAX = 3000;
export interface Root {
  v: 2;
  current: string;
  students: Record<string, Student>;
  guideSeen?: boolean;
}

export const dayNumber = (d = new Date()) =>
  Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
const emptyStudent = (): Student => ({ cards: {}, days: [] });

/** Reads the store, upgrading the first version (one student) on the way. */
export function loadRoot(defaultName: string): Root {
  const raw = read<unknown>(KEYS.hifz, null);
  const r = raw as Omit<Partial<Root>, "v"> & {
    v?: number;
    cards?: Record<string, CardState>;
    days?: number[];
  };
  if (r && r.v === 2 && r.students && typeof r.students === "object" && Object.keys(r.students).length) {
    const current = r.current && r.students[r.current] ? r.current : Object.keys(r.students)[0]!;
    return { v: 2, current, students: r.students, guideSeen: r.guideSeen };
  }
  const first: Student =
    r && r.v === 1 && r.cards
      ? { cards: r.cards, days: Array.isArray(r.days) ? r.days : [], plan: undefined, range: undefined }
      : emptyStudent();
  return { v: 2, current: defaultName, students: { [defaultName]: first } };
}
export const saveRoot = (r: Root) => write(KEYS.hifz, r);

export class Progress {
  root: Root;
  constructor(private defaultName: string) {
    this.root = loadRoot(defaultName);
  }
  reload() {
    this.root = loadRoot(this.defaultName);
  }
  get name() {
    return this.root.current;
  }
  get me(): Student {
    return (this.root.students[this.root.current] ??= emptyStudent());
  }
  save() {
    saveRoot(this.root);
  }
  /** Runs a change on the freshest copy (another tab may have saved meanwhile). */
  update(fn: (s: Student) => void) {
    this.reload();
    fn(this.me);
    this.save();
  }
  markDay(s: Student = this.me) {
    const d = dayNumber();
    if (!s.days.includes(d)) s.days = [...s.days, d].slice(-400);
  }
  /**
   * A self-rating: 0 again (back tomorrow), 1 hard (kept, sooner), 2 good (next interval),
   * 3 easy (one interval further).
   */
  rate(key: string, q: 0 | 1 | 2 | 3) {
    if (q === 0 || q === 2) {
      this.grade(key, q === 2);
      return;
    }
    this.update((s) => {
      const today = dayNumber();
      const c = s.cards[key] ?? { l: 0, d: today, t: today };
      if (q === 1) {
        c.l = Math.max(1, c.l);
        c.d = today + Math.max(1, Math.round((INTERVALS[c.l - 1] ?? 1) / 2));
      } else {
        c.l = Math.min(c.l + 2, INTERVALS.length);
        c.d = today + INTERVALS[c.l - 1]!;
      }
      c.t = today;
      s.cards[key] = c;
      this.markDay(s);
    });
  }
  grade(key: string, ok: boolean) {
    this.update((s) => {
      const today = dayNumber();
      const c = s.cards[key] ?? { l: 0, d: today, t: today };
      if (ok) {
        c.l = Math.min(c.l + 1, INTERVALS.length);
        c.d = today + INTERVALS[c.l - 1]!;
      } else {
        c.l = 0;
        c.d = today + 1;
      }
      c.t = today;
      s.cards[key] = c;
      this.markDay(s);
    });
  }
  log(entry: Omit<LogEntry, "d">, mistakes: Omit<Mistake, "d">[] = []) {
    this.update((s) => {
      const d = dayNumber();
      s.log = [{ d, ts: Date.now(), ...entry }, ...(s.log ?? [])].slice(0, LOG_MAX);
      if (mistakes.length)
        s.mistakes = [...mistakes.map((m) => ({ ...m, d })), ...(s.mistakes ?? [])].slice(0, MISTAKES_MAX);
      this.markDay(s);
    });
    // Recitation time counts as a day with the Quran on Quran.com (scripts/qid-sync.ts), for the
    // device's own profile only: a child's practice is not added to a parent's account.
    if (entry.secs && entry.keys && this.root.current === Object.keys(this.root.students)[0])
      window.dispatchEvent(
        new CustomEvent("kunuz:quran-activity", { detail: { seconds: entry.secs, keys: entry.keys } }),
      );
  }
  /** The student's goals (the first version's single plan becomes the first goal). */
  goals(): Goal[] {
    const s = this.me;
    if (!s.goals) {
      const p = s.plan as (Partial<Plan> & { perDay?: number }) | undefined;
      s.goals = p
        ? [
            {
              id: "g1",
              target: p.target ?? "j30",
              unit: p.unit ?? "ayah",
              amount: p.amount ?? p.perDay ?? 5,
              order: p.order ?? "end",
              created: dayNumber(),
            },
          ]
        : [];
    }
    return s.goals;
  }
  saveGoals(goals: Goal[]) {
    this.update((s) => {
      s.goals = goals.slice(0, 20);
    });
  }
  /** Records badges earned now; returns the ones that are new. */
  earn(ids: string[]): string[] {
    const fresh = ids.filter((id) => !this.me.badges?.[id]);
    if (fresh.length)
      this.update((s) => {
        s.badges ??= {};
        for (const id of fresh) s.badges[id] ??= dayNumber();
      });
    return fresh;
  }
  memorized(): string[] {
    return Object.entries(this.me.cards)
      .filter(([, c]) => c.l >= 1)
      .map(([k]) => k);
  }
  due(): string[] {
    const today = dayNumber();
    return Object.entries(this.me.cards)
      .filter(([, c]) => c.d <= today)
      .map(([k]) => k)
      .sort(byKey);
  }
  nextDue(): number | null {
    const all = Object.values(this.me.cards).map((c) => c.d);
    return all.length ? Math.min(...all) : null;
  }
  streak(): number {
    const set = new Set(this.me.days);
    let d = dayNumber();
    if (!set.has(d)) d--;
    let n = 0;
    while (set.has(d)) {
      n++;
      d--;
    }
    return n;
  }
  students(): string[] {
    return Object.keys(this.root.students);
  }
  switchTo(name: string) {
    this.reload();
    if (this.root.students[name]) this.root.current = name;
    this.save();
  }
  addStudent(name: string): boolean {
    this.reload();
    const n = name.trim().slice(0, 40);
    if (!n || this.root.students[n]) return false;
    this.root.students[n] = emptyStudent();
    this.root.current = n;
    this.save();
    return true;
  }
  removeStudent(name: string) {
    this.reload();
    delete this.root.students[name];
    if (!Object.keys(this.root.students).length) this.root.students[this.defaultName] = emptyStudent();
    if (!this.root.students[this.root.current]) this.root.current = Object.keys(this.root.students)[0]!;
    this.save();
  }
  resetCurrent() {
    this.update((s) => {
      s.cards = {};
      s.days = [];
      s.log = [];
      s.mistakes = [];
      s.badges = {};
    });
  }
  /** The longest run of consecutive days. */
  bestStreak(): number {
    const days = [...new Set(this.me.days)].sort((a, b) => a - b);
    let best = 0;
    let run = 0;
    for (let i = 0; i < days.length; i++) {
      run = i > 0 && days[i]! === days[i - 1]! + 1 ? run + 1 : 1;
      best = Math.max(best, run);
    }
    return best;
  }
  /** Merges a backup file: for each student and ayah the most recent answer wins. */
  merge(got: unknown): boolean {
    const g = got as Omit<Partial<Root>, "v"> & { v?: number; cards?: Record<string, CardState> };
    const incoming: Record<string, Student> =
      g && g.v === 2 && g.students
        ? g.students
        : g && g.v === 1 && g.cards
          ? { [this.name]: { cards: g.cards, days: (g as { days?: number[] }).days ?? [] } }
          : {};
    if (!Object.keys(incoming).length) return false;
    this.reload();
    for (const [name, st] of Object.entries(incoming)) {
      if (!st || typeof st.cards !== "object") continue;
      const mine = (this.root.students[name.slice(0, 40)] ??= emptyStudent());
      for (const [k, c] of Object.entries(st.cards)) {
        if (!/^\d{1,3}:\d{1,3}$/.test(k) || typeof c?.l !== "number" || typeof c?.d !== "number") continue;
        const have = mine.cards[k];
        if (!have || (c.t ?? 0) > have.t) mine.cards[k] = { l: c.l, d: c.d, t: c.t ?? 0 };
      }
      mine.days = [
        ...new Set([...mine.days, ...(Array.isArray(st.days) ? st.days.filter(Number.isFinite) : [])]),
      ]
        .sort((a, b) => a - b)
        .slice(-400);
      mine.plan ??= st.plan;
      if (Array.isArray(st.log)) {
        const id = (e: LogEntry) => e.id ?? `${e.d}|${e.what}|${e.right}`;
        const seen = new Set((mine.log ?? []).map(id));
        const more = st.log.filter((e) => e && typeof e.what === "string" && !seen.has(id(e)));
        mine.log = [...(mine.log ?? []), ...more]
          .sort((a, b) => (b.ts ?? b.d * 864e5) - (a.ts ?? a.d * 864e5))
          .slice(0, LOG_MAX);
      }
      if (Array.isArray(st.mistakes)) {
        const id = (x: Mistake) => `${x.k}|${x.w}|${x.d}|${x.s ?? ""}`;
        const seen = new Set((mine.mistakes ?? []).map(id));
        const more = st.mistakes.filter((x) => x && typeof x.k === "string" && !seen.has(id(x)));
        mine.mistakes = [...(mine.mistakes ?? []), ...more].sort((a, b) => b.d - a.d).slice(0, MISTAKES_MAX);
      }
      if (Array.isArray(st.goals) && !mine.goals?.length) mine.goals = st.goals.slice(0, 20);
      if (st.badges && typeof st.badges === "object")
        for (const [b, d] of Object.entries(st.badges)) if (Number.isFinite(d)) (mine.badges ??= {})[b] ??= d;
    }
    this.save();
    return true;
  }
}

export function byKey(x: string, y: string) {
  const [a1, b1] = x.split(":").map(Number) as [number, number];
  const [a2, b2] = y.split(":").map(Number) as [number, number];
  return a1 - a2 || b1 - b2;
}
