/**
 * The parts of a live recitation on their way to /recite. Each is sent as soon as it is cut and
 * tried again when the network or the service fails; none can hold the others back: a part that is
 * late is put in its place when it comes, and one that never comes is reported as not checked.
 */
import type { Heard } from "./follow";
import type { FailCode, Trouble } from "./listener";
import { ReciteError, recognize } from "./voice";

/** How long the parts after a late one wait for it. */
const GRACE = 4000;
const AT_ONCE = 3;
/** Waits before each new try, by what went wrong. */
const RETRY: Record<string, number[]> = {
  network: [1000, 2000, 4000, 8000],
  slow: [4000, 8000, 15000],
  busy: [1500, 4000],
};

interface Part {
  t0: number;
  t1: number;
  wav: Blob;
  tries: number;
  state: "queued" | "sent" | "waiting" | "done" | "lost";
  words: Heard[];
  doneAt: number;
  given: boolean;
}

export interface PartEvents {
  heard(words: Heard[]): void;
  lost(t0: number, t1: number): void;
  waiting(n: number): void;
  trouble(t: Trouble): void;
  failed(code: FailCode): void;
}

const offline = () => typeof navigator !== "undefined" && navigator.onLine === false;

export class PartQueue {
  private parts: Part[] = [];
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private lostInARow = 0;
  private stopped = false;
  /** The service said no for good (allowance used up, not offered): nothing more is sent. */
  private closed = false;
  private wakers: (() => void)[] = [];

  constructor(
    private ev: PartEvents,
    private send: typeof recognize = recognize,
  ) {}

  add(t0: number, seconds: number, wav: Blob) {
    if (this.stopped) return;
    this.parts.push({
      t0,
      t1: t0 + seconds,
      wav,
      tries: 0,
      state: this.closed ? "lost" : "queued",
      words: [],
      doneAt: 0,
      given: false,
    });
    this.pump();
  }

  private get open() {
    return this.parts.filter((p) => p.state !== "done" && p.state !== "lost").length;
  }

  private later(ms: number, fn: () => void) {
    const t = setTimeout(() => {
      this.timers.delete(t);
      if (!this.stopped) fn();
    }, ms);
    this.timers.add(t);
  }

  private pump() {
    if (this.stopped) return;
    if (!this.closed)
      for (const p of this.parts) {
        if (this.parts.filter((x) => x.state === "sent").length >= AT_ONCE) break;
        if (p.state === "queued") void this.one(p);
      }
    this.ev.waiting(this.open);
    this.give();
    if (!this.open) this.wakers.splice(0).forEach((f) => f());
  }

  private async one(p: Part) {
    p.state = "sent";
    p.tries++;
    try {
      const r = await this.send(p.wav);
      if (this.stopped) return;
      p.words = r.words.map(([w, a, b]) => ({ w, t0: p.t0 + a, t1: p.t0 + b }));
      p.state = "done";
      p.doneAt = Date.now();
      this.lostInARow = 0;
      this.ev.trouble(null);
    } catch (e) {
      if (this.stopped) return;
      const code = e instanceof ReciteError ? e.code : "network";
      this.onError(p, code);
    }
    this.pump();
  }

  private onError(p: Part, code: ReciteError["code"]) {
    if (code === "network" && offline()) {
      // Nothing is lost while the connection is away: the part goes when it is back.
      p.tries--;
      p.state = "waiting";
      this.ev.trouble("offline");
      this.whenOnline(() => {
        p.state = "queued";
        this.pump();
      });
      return;
    }
    const wait = RETRY[code]?.[p.tries - 1];
    if (wait !== undefined) {
      p.state = "waiting";
      if (p.tries > 1) this.ev.trouble("reconnecting");
      this.later(wait, () => {
        p.state = "queued";
        this.pump();
      });
      return;
    }
    p.state = "lost";
    this.lostInARow++;
    if (code === "quota" || code === "unavailable") {
      this.closed = true;
      for (const x of this.parts) if (x.state === "queued" || x.state === "waiting") x.state = "lost";
      this.ev.failed(code);
    } else if (this.lostInARow >= 2) this.ev.failed(code === "network" ? "network" : "busy");
  }

  private whenOnline(fn: () => void) {
    const check = () => (offline() ? this.later(1000, check) : fn());
    this.later(1000, check);
  }

  /** Gives the words of the parts in order; a part that is late holds the next ones back a little only. */
  private give() {
    let late = false;
    for (const p of this.parts) {
      if (p.given) continue;
      if (p.state === "done") {
        const wait = late ? p.doneAt + GRACE - Date.now() : 0;
        if (wait > 0) {
          this.later(wait, () => this.give());
          return;
        }
        p.given = true;
        if (p.words.length) this.ev.heard(p.words);
      } else if (p.state === "lost") {
        p.given = true;
        this.ev.lost(p.t0, p.t1);
      } else late = true;
    }
  }

  /** Waits (at most `ms`) until every part has its text or is given up. */
  async settled(ms: number): Promise<void> {
    if (this.open && !this.stopped)
      await Promise.race([
        new Promise<void>((r) => this.wakers.push(r)),
        new Promise<void>((r) => setTimeout(r, ms)),
      ]);
    if (this.stopped) return;
    for (const p of this.parts) if (p.state !== "done" && p.state !== "lost") p.state = "lost";
    // The end of the wait: whatever is ready is given now, in order.
    for (const p of this.parts) p.doneAt = 0;
    this.give();
    this.ev.waiting(0);
  }

  stop() {
    this.stopped = true;
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.wakers.splice(0).forEach((f) => f());
  }
}
