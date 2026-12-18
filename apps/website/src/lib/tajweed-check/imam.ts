/**
 * The «imam»: turns what the model heard (the Quran phonetic script) into per-word tajweed remarks,
 * the way a teacher corrects a student. A TypeScript port of HisnLabs' rule engine (imam.py,
 * Apache-2.0, https://github.com/HisnLabs/tajweed): the expected script of each stretch of an
 * ayah is built in advance (scripts/tajweed-ref/build_refs.py → public/data/tajweed-ref), the heard
 * script is aligned to it letter by letter, and each rule is read in what was heard (madd = how many
 * times the long vowel repeats, ghunnah = how long the nasal is held, ں ikhfa, ۾ iqlab, ڇ qalqalah).
 * What is left over (another letter, another vowel, a missing letter) is a clear mistake.
 */
import { distance, opcodes } from "./levenshtein";

export const LONG = new Set(["ا", "ۥ", "ۦ"]);
const HARAKAT = new Set(["َ", "ُ", "ِ"]);
const NASAL = new Set(["ن", "م"]);
const ONSET = 3;
const TIME_SIX = 8.3;
const TIME_FIVE = 7.0;

export type Lang = "ar" | "en";
/** rule → [allowed counts, Arabic name, English name] */
export const MADD: Record<string, [number[], string, string]> = {
  NormalMaddRule: [[2], "المد الطبيعي", "natural madd"],
  MonfaselMaddRule: [[2, 4, 5], "المد المنفصل", "separated madd (munfasil)"],
  MottaselMaddRule: [[4, 5, 6], "المد المتصل", "joined madd (muttasil)"],
  MottaselMaddPauseRule: [[4, 5, 6], "المد المتصل وقفا", "joined madd at a stop"],
  LazemMaddRule: [[6], "المد اللازم", "necessary madd (lazim)"],
  AaredMaddRule: [[2, 4, 6], "المد العارض للسكون", "madd before a stop (ʿarid)"],
  LeenMaddRule: [[2, 4, 6], "مد اللين", "soft madd (lin)"],
  BadalMadd: [[2], "مد البدل", "madd after a hamza (badal)"],
  LeenHamzaMadd: [[4, 6], "مد اللين المهموز", "soft madd before a hamza"],
};

export interface Unit {
  s: number;
  e: number;
  kind: string;
  word: number;
  golden: number;
  allowed: number[];
  rule: string;
  char: string;
}
export interface Ref {
  words: string[];
  phonemes: string;
  spans: [number, number][];
  units: Unit[];
  /** per word: its index in the ayah (a word repeated after a stop appears twice) */
  index: number[];
  /** positions in `words` where a breath ends */
  ends: number[];
}
/** One ayah as stored: its words, where each pause-to-pause stretch starts, and the packed references. */
export interface AyahRefs {
  w: string[];
  seg: number[];
  r: Record<string, [string, number[], [number, number, number, number, number, number, number, string][]]>;
}
export interface RefMeta {
  kinds: string[];
  rules: string[];
}

function unpack(a: AyahRefs, meta: RefMeta, i: number, j: number): Ref | null {
  const p = a.r[`${i}-${j}`];
  if (!p) return null;
  const first = a.seg[i]!;
  const last = j + 1 < a.seg.length ? a.seg[j + 1]! : a.w.length;
  const words = a.w.slice(first, last);
  const spans: [number, number][] = [];
  for (let k = 0; k < p[1].length; k += 2) spans.push([p[1][k]!, p[1][k + 1]!]);
  const units = p[2].map(([s, e, kind, word, golden, mask, rule, char]) => ({
    s,
    e,
    kind: meta.kinds[kind]!,
    word,
    golden,
    allowed: [0, 1, 2, 3, 4, 5, 6, 7].filter((n) => mask & (1 << n)),
    rule: rule >= 0 ? meta.rules[rule]! : "",
    char,
  }));
  return {
    words,
    phonemes: p[0],
    spans,
    units,
    index: words.map((_, k) => first + k),
    ends: [words.length - 1],
  };
}

function join(parts: Ref[]): Ref {
  const out: Ref = { words: [], phonemes: "", spans: [], units: [], index: [], ends: [] };
  for (const r of parts) {
    const o = out.phonemes.length;
    const w0 = out.words.length;
    out.words.push(...r.words);
    out.index.push(...r.index);
    out.spans.push(...r.spans.map(([x, y]) => [x + o, y + o] as [number, number]));
    out.units.push(...r.units.map((u) => ({ ...u, s: u.s + o, e: u.e + o, word: u.word + w0 })));
    out.phonemes += r.phonemes;
    out.ends.push(out.words.length - 1);
  }
  return out;
}

/**
 * The ayah as the reciter delivered it: where they stopped (at the mushaf's pause marks: the word
 * before takes its pausal form) and where they started again (maybe one stretch back). Each breath
 * is judged against its own reference, so a correct stop is not taken for a mistake. Stops are
 * only looked for at the mushaf's marks, so any stop that explains what was heard better is taken
 * (margin 1; the original engine, free to stop after any word, asks for 3).
 */
export function recited(a: AyahRefs, meta: RefMeta, heard: string, margin = 1): Ref {
  const m = a.seg.length;
  const has = (i: number, j: number) => !!a.r[`${i}-${j}`];
  // Start: the whole ayah in one breath, or the longest stretches the references allow.
  let phr: [number, number][] = [];
  for (let i = 0; i < m;) {
    let j = m - 1;
    while (j > i && !has(i, j)) j--;
    phr.push([i, j]);
    i = j + 1;
  }
  const cache = new Map<string, Ref | null>();
  const ref = (i: number, j: number) => {
    const k = `${i}-${j}`;
    if (!cache.has(k)) cache.set(k, unpack(a, meta, i, j));
    return cache.get(k)!;
  };
  const cost = (p: [number, number][]) => distance(p.map(([i, j]) => ref(i, j)!.phonemes).join(""), heard);
  let best = cost(phr);
  for (;;) {
    let bestCand: [number, number][] | null = null;
    let bestCost = Infinity;
    phr.forEach(([i, j], n) => {
      for (let k = i + 1; k <= j; k++)
        for (let r = Math.max(i, k - 1); r <= k; r++) {
          if (!has(i, k - 1) || !has(r, j)) continue;
          const c = [...phr.slice(0, n), [i, k - 1], [r, j], ...phr.slice(n + 1)] as [number, number][];
          const v = cost(c);
          if (v < bestCost) [bestCost, bestCand] = [v, c];
        }
    });
    if (!bestCand || bestCost > best - margin) break;
    best = bestCost;
    phr = bestCand;
  }
  return join(phr.map(([i, j]) => ref(i, j)!));
}

/** b[i] = position in the heard script that corresponds to position i of the expected one */
function boundaries(ref: string, heard: string): number[] {
  const b = new Array<number>(ref.length + 1).fill(0);
  for (const [, i1, i2, j1, j2] of opcodes(ref, heard))
    for (let k = i1; k <= i2; k++) b[k] = j1 + (i2 > i1 ? Math.round(((k - i1) * (j2 - j1)) / (i2 - i1)) : 0);
  b[ref.length] = heard.length;
  return b;
}

/** the run of c in heard[a:b], grown over its neighbours */
function run(heard: string, a: number, b: number, c: string): [number, number, number] {
  let k = -1;
  for (let x = a; x < b; x++)
    if (heard[x] === c) {
      k = x;
      break;
    }
  if (k < 0) return [0, a, a];
  let s = k;
  let e = k;
  while (s > 0 && heard[s - 1] === c) s--;
  while (e < heard.length && heard[e] === c) e++;
  return [e - s, s, e];
}

function dur(heard: string, times: number[], s: number, e: number): number {
  const a = s && HARAKAT.has(heard[s - 1]!) ? times[s - 1]! : times[s]!;
  return Math.max(0, times[Math.min(e, times.length - 1)]! - a);
}

/** seconds per count: half the median natural madd of this recitation (or of the session so far) */
function tempoOf(
  ref: Ref,
  heard: string,
  b: number[],
  times: number[] | null,
  tempo: number[] | null,
): number | null {
  if (!times || times.length !== heard.length + 1) return null;
  const ends = new Set(ref.ends);
  let nat: number[] = [];
  for (const u of ref.units)
    if (u.kind === "madd" && u.rule === "NormalMaddRule" && !ends.has(u.word)) {
      const [n, s, e] = run(heard, Math.max(0, b[u.s]! - 1), Math.min(heard.length, b[u.e]! + 1), u.char);
      if (n >= 1 && n <= 3) nat.push(dur(heard, times, s, e));
    }
  nat = nat.filter((d) => d > 0.08 && d < 2);
  if (tempo) {
    tempo.push(...nat);
    tempo.splice(0, Math.max(0, tempo.length - 40));
  }
  const src = nat.length >= 2 ? nat : tempo && tempo.length >= 3 ? tempo : [];
  if (!src.length) return null;
  const s = [...src].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)]! / 2;
}

const COUNTS_AR: Record<number, string> = {
  2: "حركتان",
  3: "ثلاث حركات",
  4: "أربع حركات",
  5: "خمس حركات",
  6: "ست حركات",
};
const counts = (n: number, l: Lang) =>
  l === "ar" ? (n ? (COUNTS_AR[n] ?? `${n} حركات`) : "بلا مد") : `${n} counts`;
const VOWEL: Record<string, [string, string]> = {
  "َ": ["فتحة", "a (fatha)"],
  "ُ": ["ضمة", "u (damma)"],
  "ِ": ["كسرة", "i (kasra)"],
};

const T: Record<string, [string, string]> = {
  madd_short: ["{name}: {heard} بدل {want}", "{name} too short: {heard} instead of {want}"],
  madd_long: ["{name}: {heard} بدل {want}", "{name} too long: {heard} instead of {want}"],
  madd_missing: ["{name}: المد محذوف", "{name} dropped: the vowel must be lengthened"],
  madd_added: ["مد زائد في غير موضعه", "a vowel lengthened where there is no madd"],
  madd_uneven: ["{name}: سوِّ بين المدود ({lens})", "{name}: keep the same length every time ({lens})"],
  ghunnah_short: ["الغنة ناقصة: أطِل الغنة حركتين", "ghunnah too short: hold the nasal sound for 2 counts"],
  ikhfa_izhar: [
    "إخفاء: أظهرتَ النون، والصواب إخفاؤها مع الغنة",
    "ikhfaʾ: the nun was pronounced clearly; hide it with ghunnah",
  ],
  ikhfa_short: ["إخفاء: الغنة قصيرة", "ikhfaʾ: the ghunnah is too short"],
  iqlab_missed: [
    "إقلاب: تُقلب النون ميمًا مخفاة مع الغنة",
    "iqlab: the nun becomes a hidden mim with ghunnah before ب",
  ],
  idgham_missed: [
    "إدغام: أظهرتَ النون، والصواب إدغامها في {letter}",
    "idgham: the nun was pronounced; merge it into {letter}",
  ],
  idgham_ghunnah_short: ["إدغام بغنة: الغنة ناقصة", "idgham with ghunnah: the ghunnah is missing"],
  shadda_missing: ["الشدة على {letter} غير ظاهرة", "the shadda on {letter} was not pronounced"],
  qalqalah_missing: ["القلقلة غير ظاهرة على {letter}", "qalqalah missing on {letter}: let it bounce"],
  letter: ["نطقتَ {heard} بدل {want}", "pronounced {heard} instead of {want}"],
  vowel: ["الحركة: {heard} بدل {want}", "wrong vowel: {heard} instead of {want}"],
  dropped: ["سقط حرف: {want}", "a sound was dropped: {want}"],
  added: ["زيادة: {heard}", "an extra sound: {heard}"],
  word_missing: ["لم تُقرأ هذه الكلمة", "this word was not heard"],
};
function msg(kind: string, k: Record<string, string>, l: Lang) {
  return T[kind]![l === "ar" ? 0 : 1].replace(/\{(\w+)\}/g, (_, x: string) => k[x] ?? "");
}

export interface Note {
  rule: string;
  severity: "jali" | "khafi";
  msg: string;
}
export interface WordResult {
  word: string;
  index: number;
  stop: boolean;
  ok: boolean;
  notes: Note[];
  madd: { rule: string; heard: number; name: string }[];
}

/**
 * Did the reciter go back and read part of the ayah again? (An extra stretch that is, up to a few
 * sounds, a piece of the ayah itself.) Going back is allowed: it is not a mistake.
 */
function isRepeat(got: string, phonemes: string): boolean {
  const g = stripLen(got);
  const p = stripLen(phonemes);
  if (g.length < 6) return false;
  if (p.includes(g)) return true;
  const tol = Math.max(2, Math.round(g.length * 0.15));
  for (let s = 0; s + g.length - tol <= p.length; s++)
    if (distance(g, p.slice(s, s + g.length)) <= tol) return true;
  return false;
}

/** a sound without its length: runs collapsed, length marks of madd / ghunnah removed */
function stripLen(s: string): string {
  let out = "";
  for (const c of s) if (out[out.length - 1] !== c) out += c;
  return [...out].filter((c) => !LONG.has(c) && !"ںڇ۾".includes(c)).join("");
}

/**
 * heardProbs: the model's confidence per heard symbol: a remark about sounds it is unsure of
 * (< minProb; a clear mistake < minProbJali) is left out — better say nothing than correct a reciter
 * who was right. heardTimes: time (s) of each heard symbol plus the end: long madds are timed.
 */
export function listen(
  ref: Ref,
  heardIn: string,
  lang: Lang,
  opts: { probs?: number[]; times?: number[]; minProb?: number; minProbJali?: number; tempo?: number[] } = {},
): WordResult[] {
  const heard = heardIn.replace(/ /g, "");
  const probs = opts.probs ?? null;
  const minProb = opts.minProb ?? 0.3;
  const jaliThr = opts.minProbJali ?? minProb;
  const b = boundaries(ref.phonemes, heard);
  const notes: Note[][] = ref.words.map(() => []);
  const covered = new Array<boolean>(ref.phonemes.length).fill(false);
  let span: [number, number] = [0, 0];
  const unsure = (hs: number, he: number, thr = minProb) => {
    if (!probs) return false;
    const seg = probs.slice(Math.max(0, hs - 1), Math.min(probs.length, he + 1));
    return seg.length > 0 && Math.min(...seg) < thr;
  };
  const add = (
    w: number,
    rule: string,
    sev: Note["severity"],
    kind: string,
    k: Record<string, string> = {},
  ) => {
    if (unsure(...span)) return;
    notes[w]!.push({ rule, severity: sev, msg: msg(kind, k, lang) });
  };
  const moreNun = (u: Unit, hs: number, he: number) =>
    (heard.slice(Math.max(0, hs - 2), he).match(/ن/g) ?? []).length >
    (ref.phonemes.slice(Math.max(0, u.s - 2), u.e).match(/ن/g) ?? []).length;
  const nameOf = (rule: string) => MADD[rule]![lang === "ar" ? 1 : 2];

  const maddSeen = new Map<string, [number, number][]>();
  const maddHeard: WordResult["madd"][] = ref.words.map(() => []);
  const unit = tempoOf(ref, heard, b, opts.times ?? null, opts.tempo ?? null);
  for (const u of ref.units) {
    for (let x = u.s; x < u.e; x++) covered[x] = true;
    const hs = b[u.s]!;
    const he = b[u.e]!;
    span = [hs, he];
    if (u.kind === "madd") {
      let [n, rs, re] = run(heard, Math.max(0, hs - 1), Math.min(heard.length, he + 1), u.char);
      if (u.rule.startsWith("Leen") && n > 0) n += 1;
      const sym = n;
      let shown = n ? (n <= 3 ? 2 : n <= 5 ? 4 : 6) : 0;
      if (unit && opts.times && (n === 4 || n === 5)) {
        const tc = dur(heard, opts.times, rs, re) / unit;
        n = tc >= TIME_SIX ? 6 : tc >= TIME_FIVE ? 5 : 4;
        shown = tc >= TIME_SIX ? 6 : 4;
      }
      const allowed = u.allowed.length ? u.allowed : MADD[u.rule]![0];
      const near = allowed.reduce((p, a) => (Math.abs(a - n) < Math.abs(p - n) ? a : p), allowed[0]!);
      if (!maddSeen.has(u.rule)) maddSeen.set(u.rule, []);
      maddSeen.get(u.rule)!.push([u.word, sym]);
      if (shown && u.rule !== "NormalMaddRule")
        maddHeard[u.word]!.push({ rule: u.rule, heard: shown, name: nameOf(u.rule) });
      if (n === 0 && !u.rule.startsWith("Leen"))
        add(u.word, u.rule, "jali", "madd_missing", { name: nameOf(u.rule) });
      else if (Math.abs(n - near) > 1 && !unsure(hs, he)) {
        const want = allowed.includes(u.golden) ? u.golden : near;
        notes[u.word]!.push({
          rule: u.rule,
          severity: "khafi",
          msg: msg(
            n > near ? "madd_long" : "madd_short",
            { name: nameOf(u.rule), heard: counts(n, lang), want: counts(want, lang) },
            lang,
          ),
        });
      }
    } else if (u.kind === "qalqalah") {
      if (!heard.slice(Math.max(0, hs - 1), he + 1).includes("ڇ"))
        add(u.word, "qalqalah", "khafi", "qalqalah_missing", { letter: u.s ? ref.phonemes[u.s - 1]! : "" });
    } else if (u.kind === "ikhfa") {
      const [n] = run(heard, hs, Math.max(he, hs + 1), "ں");
      if (n === 0 && heard.slice(hs, he + 1).includes("ن")) add(u.word, "ikhfa", "khafi", "ikhfa_izhar");
      else if (n && n < u.golden - 1) add(u.word, "ikhfa", "khafi", "ikhfa_short");
    } else if (u.kind === "iqlab") {
      if (!heard.slice(Math.max(0, hs - 1), he + 1).includes("۾"))
        add(u.word, "iqlab", "khafi", "iqlab_missed");
    } else if (u.kind === "ghunnah" || u.kind === "idgham_ghunnah") {
      const [n] = run(heard, Math.max(0, hs - 1), Math.min(heard.length, he + 1), u.char);
      if (u.kind === "idgham_ghunnah" && u.char !== "ن" && moreNun(u, hs, he))
        add(u.word, "idgham", "khafi", "idgham_missed", { letter: u.char });
      else if (n < u.golden)
        add(u.word, u.kind, "khafi", u.kind === "ghunnah" ? "ghunnah_short" : "idgham_ghunnah_short");
    } else if (u.kind === "shadda" || u.kind === "idgham") {
      const [n] = run(heard, Math.max(0, hs - 1), Math.min(heard.length, he + 1), u.char);
      if (u.kind === "idgham" && moreNun(u, hs, he))
        add(u.word, "idgham", "khafi", "idgham_missed", { letter: u.char });
      else if (n === 1) add(u.word, "shadda", "jali", "shadda_missing", { letter: u.char });
    }
  }

  // Whatever the rules did not explain: other letters, vowels, dropped or added sounds.
  const okSet = new Set([...LONG, "ڇ", "ں", "۾", "ن", "م"]);
  for (const [tag, i1, i2, j1, j2] of opcodes(ref.phonemes, heard)) {
    if (tag === "equal") continue;
    const exp = ref.phonemes.slice(i1, i2);
    const got = heard.slice(j1, j2);
    if (
      i2 > i1 &&
      covered.slice(i1, i2).every(Boolean) &&
      (!got || [...got].every((c) => exp.includes(c) || okSet.has(c)))
    )
      continue; // a length / ghunnah difference: judged above
    if (
      tag === "insert" &&
      ref.units.some(
        (u) => u.kind === "madd" && u.s <= i1 && i1 <= u.e && [...got].every((c) => c === u.char),
      )
    )
      continue;
    let w = ref.spans.findIndex(([a, z]) => a <= i1 && i1 < z);
    if (w < 0) w = ref.words.length - 1;
    span = [j1, j2];
    if (i1 < ONSET) continue; // the first sounds of a breath: often clipped by the recording
    const e = stripLen(exp);
    const g = stripLen(got);
    if (e === g) continue;
    if (unsure(j1, j2, jaliThr)) continue;
    if (tag === "replace" && e.length === 1 && g.length === 1 && HARAKAT.has(e) && HARAKAT.has(g)) {
      const L = lang === "ar" ? 0 : 1;
      notes[w]!.push({
        rule: "vowel",
        severity: "jali",
        msg: msg("vowel", { want: VOWEL[e]![L], heard: VOWEL[g]![L] }, lang),
      });
    } else if (tag === "replace") add(w, "letter", "jali", "letter", { want: exp, heard: got });
    else if (tag === "delete") {
      if (exp.length === 1 && (LONG.has(exp) || HARAKAT.has(exp))) continue;
      add(w, "dropped", "jali", "dropped", { want: exp });
    } else {
      if (i1 === 0 || i1 === ref.phonemes.length) continue;
      if ([...got].every((c) => LONG.has(c))) {
        if (got.length >= 2) add(w, "madd_added", "khafi", "madd_added");
        continue;
      }
      if (got.length === 1 && HARAKAT.has(got)) continue;
      if (isRepeat(got, ref.phonemes)) continue;
      add(w, "added", "jali", "added", { heard: got });
    }
  }

  // A word whose sounds are (almost) all missing was skipped.
  ref.spans.forEach(([a, z], k) => {
    if (z > a && b[z]! - b[a]! <= Math.max(0, Math.floor((z - a) / 4)))
      notes[k] = [{ rule: "word", severity: "jali", msg: msg("word_missing", {}, lang) }];
  });

  // The same kind of madd keeps the same length through the recitation.
  for (const [rule, seen] of maddSeen) {
    if (
      !["MonfaselMaddRule", "MottaselMaddRule", "AaredMaddRule", "BadalMadd"].includes(rule) ||
      seen.length < 2
    )
      continue;
    const lens = seen.map(([, n]) => n).filter(Boolean);
    if (lens.length && Math.max(...lens) - Math.min(...lens) >= 2) {
      const avg = Math.round(lens.reduce((x, y) => x + y, 0) / lens.length);
      const w = seen.reduce((p, x) => (Math.abs(x[1] - avg) > Math.abs(p[1] - avg) ? x : p))[0];
      notes[w]!.push({
        rule: `${rule}:uneven`,
        severity: "khafi",
        msg: msg("madd_uneven", { name: nameOf(rule), lens: lens.join(" / ") }, lang),
      });
    }
  }

  return ref.words.map((word, k) => ({
    word,
    index: ref.index[k]!,
    stop: ref.ends.slice(0, -1).includes(k),
    ok: notes[k]!.length === 0,
    notes: notes[k]!,
    madd: maddHeard[k]!,
  }));
}
