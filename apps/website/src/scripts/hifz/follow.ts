/**
 * Following the reader through the passage: the words heard, in the order they were said, aligned
 * with the passage's words (align.ts, open end). Shared by both ways of listening, so the reader's
 * place is kept when the listening changes or starts again.
 */
import { MATCH, align, plainWord, sameWord, startsWord, type WordState } from "./align";

export interface Heard {
  w: string;
  /** Seconds from the start of the session (pauses excluded). */
  t0: number;
  t1: number;
}

/** What a session needs to go on later from where it stopped (kept on the device). */
export interface FollowSnapshot {
  /** One letter per word: o right, w wrong, m missing, p not reached. */
  s: string;
  /** What was heard instead, by word. */
  h: Record<number, string>;
}

/** What a word said again just after it was recited is worth, beside a match ahead. */
const REPEAT = MATCH * 0.6;

const LETTER: Record<WordState, string> = { ok: "o", wrong: "w", missing: "m", pending: "p" };
const STATE: Record<string, WordState> = { o: "ok", w: "wrong", m: "missing", p: "pending" };

const FORMULAS = [
  "اعوذ بالله من الشيطان الرجيم",
  "اعوذ بالله السميع العليم من الشيطان الرجيم",
  "بسم الله الرحمن الرحيم",
  "صدق الله العظيم",
].map((t) => t.split(" ").map(plainWord));
const OWN = new WeakMap<string[], number[]>();

/**
 * The words said around a recitation (seeking refuge, the basmala before a surah, «صدق الله
 * العظيم») are not mistakes: they are emptied, unless the passage itself has them there.
 */
export function withoutFormulas(heard: string[], passage: string[]): string[] {
  const p = heard.map(plainWord);
  const own = ownWords(passage);
  const out = [...heard];
  FORMULAS.forEach((f, n) => {
    if (own[n] === f.length) return;
    for (let i = 0; i < p.length; i++) {
      // As much of it as has been said so far (at least its first two words).
      let k = 0;
      while (k < f.length && i + k < p.length && p[i + k] === f[k]) k++;
      const soFar = k >= 2 && i + k === p.length && k > own[n]!;
      if (k === f.length || soFar) for (let x = i; x < i + k; x++) out[x] = "";
    }
  });
  return out;
}

/** How many of each formula's first words the passage itself has, one after another («بسم الله» in al-Fatihah). */
function ownWords(passage: string[]): number[] {
  let own = OWN.get(passage);
  if (!own) {
    own = FORMULAS.map((f) => {
      let best = 0;
      for (let j = 0; j < passage.length; j++) {
        let k = 0;
        while (k < f.length && j + k < passage.length && sameWord(f[k]!, passage[j + k]!)) k++;
        best = Math.max(best, k);
      }
      return best;
    });
    OWN.set(passage, own);
  }
  return own;
}

export class LiveAligner {
  states: WordState[];
  heardOf: number[];
  heard: Heard[] = [];
  /** Words before baseW (and heard words before baseH) are settled. */
  baseW = 0;
  baseH = 0;
  /** Stretches of the session (seconds) whose words could not be checked. */
  readonly gaps: [number, number][] = [];
  /** The states without the words still being spoken. */
  private sure: WordState[];
  constructor(
    public words: string[],
    private onSettle?: (from: number, to: number) => void,
  ) {
    this.states = words.map(() => "pending");
    this.sure = [...this.states];
    this.heardOf = words.map(() => -1);
  }

  /** Words heard for good. A part may be answered late: its words still go in their own place. */
  add(words: Heard[]) {
    if (!words.length) return;
    const t = words[0]!.t0;
    let at = this.heard.length;
    while (at > 0 && this.heard[at - 1]!.t0 > t) at--;
    if (at === this.heard.length) {
      this.heard.push(...this.withoutRepeat(words));
    } else {
      this.heard.splice(at, 0, ...words);
      // Something already settled was said after these words: the whole recitation is followed again.
      if (at < this.baseH) this.baseW = this.baseH = 0;
    }
    this.realign([]);
  }

  /** Words still being spoken: shown at once, nothing is settled by them. */
  preview(words: string[]) {
    if (words.length) this.realign(words);
  }

  /** A stretch that was recited but could not be checked. */
  gap(t0: number, t1: number) {
    this.gaps.push([t0, t1]);
  }

  /** Whether a word marked missing may have been said in a stretch that could not be checked. */
  unsure(j: number): boolean {
    if (!this.gaps.length || this.states[j] !== "missing") return false;
    let before = 0;
    let after = Infinity;
    for (let x = j - 1; x >= 0; x--)
      if (this.heardOf[x]! >= 0) {
        before = this.heard[this.heardOf[x]!]!.t0;
        break;
      }
    for (let x = j + 1; x < this.words.length; x++)
      if (this.heardOf[x]! >= 0) {
        after = this.heard[this.heardOf[x]!]!.t1;
        break;
      }
    return this.gaps.some(([a, b]) => a < after && b > before);
  }

  /** Settles everything (the end of the session). */
  settleAll() {
    this.realign([]);
    const to = this.words.length;
    if (to > this.baseW) this.onSettle?.(this.baseW, to);
    this.baseW = to;
    this.baseH = this.heard.length;
  }

  /** The first word not reached yet (-1 when all were). */
  next(): number {
    return this.states.indexOf("pending");
  }

  /** The passage's last word was recited right, together with the one before it. */
  reachedEnd(): boolean {
    const n = this.words.length;
    return n > 0 && this.states[n - 1] === "ok" && (n === 1 || this.states[n - 2] === "ok");
  }

  /** What was heard after the passage's last word: the beginning of what the reader went on to. */
  beyond(): string[] {
    const h = this.heardOf[this.words.length - 1] ?? -1;
    return h < 0 ? [] : this.heard.slice(h + 1).map((x) => x.w);
  }

  /** Something of the passage has been recited. */
  get begun(): boolean {
    return this.states.some((x) => x !== "pending");
  }

  snapshot(): FollowSnapshot {
    const h: Record<number, string> = {};
    this.states.forEach((s, j) => {
      const k = this.heardOf[j]!;
      if (s === "wrong" && k >= 0) h[j] = this.heard[k]!.w;
    });
    return { s: this.states.map((x) => LETTER[x]).join(""), h };
  }

  /** Goes on from a kept session; false when it does not fit this passage. */
  restore(snap: FollowSnapshot): boolean {
    if (snap.s.length !== this.words.length || /[^owmp]/.test(snap.s)) return false;
    this.states = [...snap.s].map((x) => STATE[x]!);
    this.sure = [...this.states];
    this.heard = [];
    this.heardOf = this.words.map((_, j) => {
      const w = snap.h[j];
      if (!w) return -1;
      this.heard.push({ w, t0: -1, t1: -1 });
      return this.heard.length - 1;
    });
    const last = Math.max(snap.s.lastIndexOf("o"), snap.s.lastIndexOf("w"), snap.s.lastIndexOf("m"));
    this.baseW = last + 1;
    this.baseH = this.heard.length;
    return true;
  }

  /**
   * The reader went back and said again something already recited (to join it to what follows, or
   * to be sure): those words are emptied, so they are not taken for mistakes in what comes next.
   * A phrase that does come again in the passage («فَبِأَىِّ ءَالَآءِ رَبِّكُمَا تُكَذِّبَانِ») fits better ahead
   * and stays.
   */
  private withoutRepeat(words: Heard[]): Heard[] {
    if (words.length < 2) return words;
    const next = this.sure.indexOf("pending");
    const reached = next < 0 ? this.words.length : next;
    const recent = this.words.slice(Math.max(0, reached - 60), reached);
    const said = words.map((h) => h.w);
    const [from, k] = run(said, recent);
    if (k < 2) return words;
    const emptied = words.map((h, i) => (i >= from && i < from + k ? { ...h, w: "" } : h));
    const before = this.heard.slice(this.baseH).map((h) => h.w);
    const fit = (hs: string[]) =>
      align(withoutFormulas([...before, ...hs], this.words), this.words.slice(this.baseW), { open: true })
        .score;
    return fit(emptied.map((h) => h.w)) + REPEAT * k > fit(said) ? emptied : words;
  }

  private realign(interim: string[]) {
    const hs = withoutFormulas(
      this.heard
        .slice(this.baseH)
        .map((h) => h.w)
        .concat(interim),
      this.words,
    );
    const ws = this.words.slice(this.baseW);
    if (!ws.length || !hs.length) return;
    const r = align(hs, ws, { open: true, tail: 1 });
    // A reader joining back on: the last words heard were just recited, not a mistake in the next.
    const said = this.baseW + r.states.lastIndexOf("ok");
    for (let j = 0; j < ws.length; j++) {
      const h = r.heardOf[j]!;
      const k = this.baseH + h;
      let s = r.states[j]!;
      if (s === "wrong" && this.baseW + j > said && this.notYet(hs, r.heardEnd[said - this.baseW] ?? 0, said))
        s = "pending";
      this.states[this.baseW + j] = s;
      this.heardOf[this.baseW + j] = s !== "pending" && h >= 0 && k < this.heard.length ? k : -1;
    }
    if (interim.length) return;
    this.sure = [...this.states];
    // Settle up to the last word matched together with the one before it, once eight more
    // words have been heard after it.
    let settle = -1;
    for (let j = ws.length - 1; j >= 0; j--)
      if (r.states[j] === "ok" && (j === 0 || r.states[j - 1] === "ok") && hs.length - r.heardEnd[j]! >= 8) {
        settle = j;
        break;
      }
    if (settle >= 0) {
      const from = this.baseW;
      this.baseW += settle + 1;
      this.baseH += r.heardEnd[settle]!;
      this.onSettle?.(from, this.baseW);
    }
  }

  /**
   * Whether the words heard after the last match say nothing yet about the next word: words just
   * recited said again, or the beginning of the next word.
   */
  private notYet(hs: string[], from: number, last: number): boolean {
    const rest = hs.slice(Math.max(0, from)).filter((w) => plainWord(w));
    const lately = this.words.slice(Math.max(0, last - 12), last + 1);
    const next = this.words[last + 1] ?? "";
    return rest.every(
      (w, i) => lately.some((x) => sameWord(w, x)) || (i === rest.length - 1 && startsWord(w, next)),
    );
  }
}

/** The longest run of these heard words, one after another, found in the text: where it starts, and its length. */
function run(said: string[], text: string[]): [number, number] {
  let best: [number, number] = [0, 0];
  for (let i = 0; i < said.length; i++)
    for (let j = 0; j < text.length; j++) {
      let k = 0;
      while (i + k < said.length && j + k < text.length && sameWord(said[i + k]!, text[j + k]!)) k++;
      if (k > best[1]) best = [i, k];
    }
  return best;
}
