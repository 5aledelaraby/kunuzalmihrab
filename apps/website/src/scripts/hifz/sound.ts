/**
 * One sound at a time on the memorization page. Listening to the reciter, the reader's own
 * recordings, the microphones and the site's player take turns: whoever starts asks for the turn,
 * and whoever had it is told to stop (a recitation only pauses, it is not lost).
 */
import { quietSite } from "./ui";

export class Turn {
  private holder: { who: string; stop: () => void } | null = null;
  private since = 0;
  private siteMs = -1;
  private siteMoves = 0;
  /** Called before any sound or recording but the live recitation's own microphone, which the search by
   *  voice shares. */
  onOther: () => void = () => undefined;

  take(who: string, stop: () => void) {
    const before = this.holder;
    this.holder = { who, stop };
    this.since = Date.now();
    this.siteMoves = 0;
    if (before && before.who !== who) before.stop();
    if (who !== "live" && who !== "search") this.onOther();
    if (who !== "site") quietSite();
  }

  /** The one who has the turn is done with it. */
  free(who: string) {
    if (this.holder?.who === who) this.holder = null;
  }

  /** The site's player reports its place while it plays: the reader started it from its own bar. */
  siteAt(ms: number | null) {
    const moved = ms !== null && ms > this.siteMs && this.siteMs >= 0;
    this.siteMs = ms ?? -1;
    // The player's last report comes just after it was paused: only a place that keeps moving counts.
    this.siteMoves = moved && Date.now() - this.since > 1000 ? this.siteMoves + 1 : 0;
    if (this.siteMoves >= 2 && this.holder?.who !== "site") this.take("site", () => undefined);
  }

  /** Everything stops (leaving the page). */
  stop() {
    const h = this.holder;
    this.holder = null;
    h?.stop();
  }
}

/**
 * Keeps the screen on while listening or reciting. Phones drop it whenever the page is hidden, so
 * it is asked for again when the page is back.
 */
export class Awake {
  private wanted = new Set<string>();
  private lock: { release(): Promise<void> } | null = null;
  private asking = false;

  set(who: string, on: boolean) {
    if (on) this.wanted.add(who);
    else this.wanted.delete(who);
    void this.apply();
  }

  async apply() {
    type Lock = { release(): Promise<void>; addEventListener(t: "release", f: () => void): void };
    const wl = (navigator as Navigator & { wakeLock?: { request(t: "screen"): Promise<Lock> } }).wakeLock;
    if (!wl || this.asking) return;
    this.asking = true;
    try {
      if (this.wanted.size && !this.lock && document.visibilityState === "visible") {
        const lock = await wl.request("screen");
        this.lock = lock;
        lock.addEventListener("release", () => {
          if (this.lock === lock) this.lock = null;
        });
      }
      if (!this.wanted.size && this.lock) {
        const lock = this.lock;
        this.lock = null;
        await lock.release();
      }
    } catch {
      // Not allowed now (low battery, the page just hidden): the screen follows the phone's settings.
      this.lock = null;
    } finally {
      this.asking = false;
    }
  }
}
