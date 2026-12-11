/**
 * Notification hub for the owner's Telegram (owner choice 2026-12-11: instant messages up to a
 * limit, then a summary). One instance for the whole site (Durable Object "NotifyHub"), so every
 * visitor anywhere in the world goes through the same counters:
 *  - each event is sent at once while fewer than LIMIT_PER_MINUTE messages went out this minute
 *    (Telegram accepts about 20 a minute in one chat);
 *  - past that, events are gathered and one summary goes out every SUMMARY_EVERY_MS;
 *  - contact-form messages always go out at once;
 *  - the daily and total visit counts live here (written at most every 30 seconds), not in KV.
 * The logic (Hub) is plain TypeScript so it can be tested; NotifyHub only wires it to the platform.
 */
export type HubKind = "visit" | "leave" | "play" | "download" | "message";
export interface HubEvent {
  text: string;
  kind: HubKind;
  isNew?: boolean;
  /** Country name (summaries). */
  place?: string;
  /** What was opened or played (summaries). */
  label?: string;
}
export interface HubStorage {
  get<T>(key: string): Promise<T | undefined>;
  put(key: string, value: unknown): Promise<void>;
  getAlarm(): Promise<number | null>;
  setAlarm(at: number): Promise<void>;
}
interface Stats {
  days: Record<string, [number, number]>; // owner's day -> [visits, new visitors], last 60 days
  visits: number;
  visitors: number;
}
interface Pending {
  since: number;
  visits: number;
  newVisitors: number;
  leaves: number;
  plays: number;
  downloads: number;
  places: Record<string, number>;
  pages: Record<string, number>;
  listens: Record<string, number>;
}

export const LIMIT_PER_MINUTE = 15;
export const SUMMARY_EVERY_MS = 10 * 60_000;
const SAVE_EVERY_MS = 30_000;
const OWNER_TZ = "Asia/Ho_Chi_Minh";
const num = (n: number) => n.toLocaleString("ar-EG");
const day = (t: number) => new Intl.DateTimeFormat("en-CA", { timeZone: OWNER_TZ }).format(new Date(t));

const top = (m: Record<string, number>, n = 5) =>
  Object.entries(m)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k, v]) => `• ${k} (${num(v)})`);

export class Hub {
  private stats: Stats | null = null;
  private savedAt = 0;
  private dirty = false;
  private window = { minute: -1, sent: 0 };
  private pending: Pending | null = null;

  constructor(
    private store: HubStorage,
    private send: (text: string) => Promise<void>,
    private now: () => number = Date.now,
  ) {}

  private async loadStats(): Promise<Stats> {
    this.stats ??= (await this.store.get<Stats>("stats")) ?? { days: {}, visits: 0, visitors: 0 };
    return this.stats;
  }

  private async saveStats(force = false) {
    if (!this.dirty || !this.stats) return;
    if (!force && this.now() - this.savedAt < SAVE_EVERY_MS) return;
    for (const k of Object.keys(this.stats.days).sort().slice(0, -60)) delete this.stats.days[k];
    await this.store.put("stats", this.stats);
    this.savedAt = this.now();
    this.dirty = false;
  }

  /** Counts a visit and returns the totals line. */
  private async countVisit(isNew: boolean): Promise<string> {
    const s = await this.loadStats();
    const d = s.days[day(this.now())] ?? [0, 0];
    d[0] += 1;
    if (isNew) d[1] += 1;
    s.days[day(this.now())] = d;
    s.visits += 1;
    if (isNew) s.visitors += 1;
    this.dirty = true;
    await this.saveStats();
    return `📊 اليوم: ${num(d[0])} زيارة (${num(d[1])} زائر جديد) · الإجمالي: ${num(s.visits)} زيارة من ${num(s.visitors)} زائر`;
  }

  async handle(e: HubEvent): Promise<void> {
    let text = e.text;
    if (e.kind === "visit") text += `\n${await this.countVisit(Boolean(e.isNew))}`;
    if (e.kind === "message") return this.send(text);
    const minute = Math.floor(this.now() / 60_000);
    if (this.window.minute !== minute) this.window = { minute, sent: 0 };
    if (this.window.sent < LIMIT_PER_MINUTE && !this.pending) {
      this.window.sent += 1;
      return this.send(text);
    }
    this.gather(e);
    if ((await this.store.getAlarm()) === null) await this.store.setAlarm(this.now() + SUMMARY_EVERY_MS);
  }

  private gather(e: HubEvent) {
    const p = (this.pending ??= {
      since: this.now(),
      visits: 0,
      newVisitors: 0,
      leaves: 0,
      plays: 0,
      downloads: 0,
      places: {},
      pages: {},
      listens: {},
    });
    if (e.kind === "visit") {
      p.visits += 1;
      if (e.isNew) p.newVisitors += 1;
      if (e.place) p.places[e.place] = (p.places[e.place] ?? 0) + 1;
      if (e.label) p.pages[e.label] = (p.pages[e.label] ?? 0) + 1;
    } else if (e.kind === "leave") p.leaves += 1;
    else if (e.kind === "play" || e.kind === "download") {
      if (e.kind === "play") p.plays += 1;
      else p.downloads += 1;
      if (e.label) p.listens[e.label] = (p.listens[e.label] ?? 0) + 1;
    }
  }

  /** The summary (alarm). Instant messages resume afterwards while traffic allows. */
  async flush(): Promise<void> {
    await this.saveStats(true);
    const p = this.pending;
    this.pending = null;
    if (!p) return;
    const mins = Math.max(1, Math.round((this.now() - p.since) / 60_000));
    const lines = [
      `📦 ملخص آخر ${num(mins)} دقيقة (الزيارات كثيرة، فجُمعت في رسالة واحدة)`,
      `👥 ${num(p.visits)} زيارة (${num(p.newVisitors)} زائر جديد)`,
      p.plays || p.downloads ? `🎧 ${num(p.plays)} استماع · ⬇️ ${num(p.downloads)} تحميل` : null,
      p.leaves ? `⏱️ ${num(p.leaves)} زيارة انتهت` : null,
      Object.keys(p.places).length ? "\n🌍 أكثر الأماكن:" : null,
      ...top(p.places),
      Object.keys(p.pages).length ? "\n📄 أكثر الصفحات:" : null,
      ...top(p.pages),
      Object.keys(p.listens).length ? "\n🎧 الأكثر استماعًا:" : null,
      ...top(p.listens),
    ].filter((x): x is string => x !== null);
    if (this.stats) {
      const d = this.stats.days[day(this.now())] ?? [0, 0];
      lines.push(`\n📊 اليوم: ${num(d[0])} زيارة · الإجمالي: ${num(this.stats.visits)} زيارة`);
    }
    await this.send(lines.join("\n"));
  }
}
