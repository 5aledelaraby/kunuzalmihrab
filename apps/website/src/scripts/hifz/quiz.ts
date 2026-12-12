/**
 * Exercises on the memorization page («تمارين»): questions made from the passage itself, and from
 * the ayahs that resemble it (المتشابهات, similar.ts) for the wrong answers, so the exercises train
 * exactly the places where memorizers mix ayahs up.
 *
 * - next-words: the first half of an ayah; choose how it goes on.
 * - next-ayah: an ayah; choose the one after it.
 * - missing-word: an ayah with a word left out; choose the word.
 * - order: words of an ayah shuffled; tap them in order.
 * - which-surah: an ayah that has a twin elsewhere; choose its surah.
 */
import { plainWord } from "./align";

export type QuizKind = "next-words" | "next-ayah" | "missing-word" | "order" | "which-surah";
export interface Question {
  kind: QuizKind;
  key: string;
  /** The words shown (the blank is `blank`, for missing-word). */
  prompt: string[];
  blank?: number;
  options: string[];
  answer: number;
  /** For order: the words in their right order (options is the shuffled set). */
  order?: string[];
}
export interface QuizSource {
  keys: string[];
  /** The ayah's words as displayed. */
  words: (key: string) => Promise<string[]>;
  /** Ayahs resembling this one (any surah). */
  similar: (key: string) => Promise<string[]>;
  surahName: (s: number) => string;
  surahCount: number;
  random?: () => number;
}

const plainOf = (ws: string[]) => ws.map(plainWord).join(" ");
/** An option's letters, to tell options apart. */
const letters = (x: string) => plainOf(x.split(/\s+/)).replace(/\s+/g, " ").trim();
const cut = (ws: string[], n: number) => (ws.length > n ? [...ws.slice(0, n), "…"] : ws);

function shuffle<T>(xs: T[], rnd: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Puts the right option among up to three wrong ones, all different (by their letters). */
function withChoices(
  right: string,
  wrong: string[],
  rnd: () => number,
): { options: string[]; answer: number } | null {
  const seen = new Set([letters(right)]);
  const picked: string[] = [];
  for (const w of shuffle(wrong, rnd)) {
    const p = letters(w);
    if (!p || seen.has(p)) continue;
    seen.add(p);
    picked.push(w);
    if (picked.length === 3) break;
  }
  if (picked.length < 2) return null;
  const options = shuffle([right, ...picked], rnd);
  return { options, answer: options.indexOf(right) };
}

const split = (key: string) => key.split(":").map(Number) as [number, number];

/** Makes up to `count` questions on the passage. */
export async function makeQuiz(src: QuizSource, count: number): Promise<Question[]> {
  const rnd = src.random ?? Math.random;
  const { keys } = src;
  const words = new Map<string, string[]>();
  // Without the waqf signs, which would give away where a phrase ends.
  const bare = (w: string) =>
    w
      .split(/\s+/)
      .filter((t) => plainWord(t))
      .join(" ");
  const wordsOf = async (k: string) => {
    let w = words.get(k);
    if (!w) {
      w = (await src.words(k)).map(bare).filter(Boolean);
      words.set(k, w);
    }
    return w;
  };
  const similars = new Map<string, string[]>();
  const similarOf = async (k: string) => {
    let s = similars.get(k);
    if (!s) {
      s = await src.similar(k).catch(() => []);
      similars.set(k, s);
    }
    return s;
  };
  for (const k of keys) await wordsOf(k);
  const inPassage = new Set(keys);
  // Other ayahs to draw wrong answers from: the similar ones first, then the passage.
  const others = async (k: string) => {
    const sim = await similarOf(k);
    for (const s of sim) await wordsOf(s);
    return [
      ...sim,
      ...shuffle(
        keys.filter((x) => x !== k),
        rnd,
      ),
    ];
  };

  async function nextWords(k: string): Promise<Question | null> {
    const ws = words.get(k)!;
    if (ws.length < 4) return null;
    const half = Math.ceil(ws.length / 2);
    const right = cut(ws.slice(half), 6).join(" ");
    const wrong: string[] = [];
    for (const o of await others(k)) {
      const ow = words.get(o)!;
      if (ow.length < 3) continue;
      // The same place in the other ayah: where similar ayahs part ways.
      const tail = ow.slice(Math.min(half, ow.length - 2));
      wrong.push(cut(tail, 6).join(" "));
    }
    const c = withChoices(right, wrong, rnd);
    return c && { kind: "next-words", key: k, prompt: [...ws.slice(0, half), "…"], ...c };
  }

  async function nextAyah(k: string): Promise<Question | null> {
    const [s, a] = split(k);
    const nk = `${s}:${a + 1}`;
    if (!inPassage.has(nk)) return null;
    const right = cut(words.get(nk)!, 6).join(" ");
    const wrong: string[] = [];
    for (const o of [...(await others(nk)), ...keys])
      if (o !== nk && o !== k) wrong.push(cut(words.get(o)!, 6).join(" "));
    const c = withChoices(right, wrong, rnd);
    const ws = words.get(k)!;
    return c && { kind: "next-ayah", key: nk, prompt: ws.length > 10 ? ["…", ...ws.slice(-10)] : ws, ...c };
  }

  async function missingWord(k: string): Promise<Question | null> {
    const ws = words.get(k)!;
    if (ws.length < 3) return null;
    const mine = new Set(ws.map(plainWord));
    // Words of the similar ayahs that this one does not have: the usual slips.
    const slips: string[] = [];
    for (const o of await similarOf(k))
      for (const w of words.get(o) ?? []) if (!mine.has(plainWord(w))) slips.push(w);
    const candidates = ws.map((_, i) => i).filter((i) => plainWord(ws[i]!).length >= 3);
    if (!candidates.length) return null;
    const at = candidates[Math.floor(rnd() * candidates.length)]!;
    const pool = [...slips];
    for (const o of keys) for (const w of words.get(o)!) if (!mine.has(plainWord(w))) pool.push(w);
    const c = withChoices(ws[at]!, pool, rnd);
    return c && { kind: "missing-word", key: k, prompt: ws, blank: at, ...c };
  }

  function order(k: string): Question | null {
    const ws = words.get(k)!;
    if (ws.length < 3) return null;
    const n = Math.min(ws.length, 7);
    const start = ws.length > n ? Math.floor(rnd() * (ws.length - n + 1)) : 0;
    const part = ws.slice(start, start + n);
    let options = shuffle(part, rnd);
    for (let tries = 0; tries < 5 && plainOf(options) === plainOf(part); tries++)
      options = shuffle(part, rnd);
    return {
      kind: "order",
      key: k,
      // The words just before, for where to begin.
      prompt: start > 0 ? ["…", ...ws.slice(Math.max(0, start - 3), start)] : [],
      options,
      answer: -1,
      order: part,
    };
  }

  async function whichSurah(k: string): Promise<Question | null> {
    const [s] = split(k);
    const elsewhere = [...new Set((await similarOf(k)).map((o) => split(o)[0]).filter((x) => x !== s))];
    if (!elsewhere.length) return null;
    const right = src.surahName(s);
    const wrong = elsewhere.map((x) => src.surahName(x));
    while (wrong.length < 6) {
      const r = 1 + Math.floor(rnd() * src.surahCount);
      if (r !== s) wrong.push(src.surahName(r));
    }
    const c = withChoices(right, wrong.slice(0, Math.max(3, elsewhere.length)), rnd);
    return c && { kind: "which-surah", key: k, prompt: words.get(k)!, ...c };
  }

  const kinds: QuizKind[] = ["next-words", "missing-word", "next-ayah", "order", "which-surah"];
  const make: Record<QuizKind, (k: string) => Promise<Question | null> | Question | null> = {
    "next-words": nextWords,
    "next-ayah": nextAyah,
    "missing-word": missingWord,
    order,
    "which-surah": whichSurah,
  };
  const out: Question[] = [];
  const asked = new Set<string>();
  const order0 = shuffle(keys, rnd);
  let turn = Math.floor(rnd() * kinds.length);
  for (let i = 0; out.length < count && i < count * 4; i++) {
    const k = order0[i % order0.length]!;
    // Each question tries the next kind first, then the others, so the kinds take turns; the same
    // kind of question on the same ayah is not asked twice.
    for (let t = 0; t < kinds.length; t++) {
      const kind = kinds[(turn + t) % kinds.length]!;
      if (asked.has(`${kind}:${k}`)) continue;
      const q = await make[kind](k);
      if (q) {
        asked.add(`${kind}:${k}`);
        out.push(q);
        break;
      }
    }
    turn++;
  }
  return out;
}

/** Whether words tapped in order match (letters only: the same word may appear twice). */
export const sameOrder = (tapped: string[], right: string[]) => plainOf(tapped) === plainOf(right);
