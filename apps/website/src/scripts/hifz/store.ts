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
  /** How: voice, self, type. */
  m: string;
  /** What was recited, as a short label. */
  what: string;
  right: number;
  total: number;
}
export interface Student {
  cards: Record<string, CardState>;
  days: number[];
  plan?: Plan;
  range?: Range;
  reciter?: string;
  log?: LogEntry[];
}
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
  log(entry: Omit<LogEntry, "d">) {
    this.update((s) => {
      s.log = [{ d: dayNumber(), ...entry }, ...(s.log ?? [])].slice(0, 100);
      this.markDay(s);
    });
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
    });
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
      if (Array.isArray(st.log))
        mine.log = [...(mine.log ?? []), ...st.log].sort((a, b) => b.d - a.d).slice(0, 100);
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
