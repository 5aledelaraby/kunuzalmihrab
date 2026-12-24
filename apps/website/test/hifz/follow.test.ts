/** Following the reader's place, on the site's own text of the Quran (data/quran, only read). */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { align, plainWord, sameWord } from "../../src/scripts/hifz/align";
import { LiveAligner, withoutFormulas, type Heard } from "../../src/scripts/hifz/follow";

interface Ayah {
  surah: number;
  ayah: number;
  textUthmani: string;
  textSimple: string;
}
const ayahs = JSON.parse(
  readFileSync(new URL("../../../../data/quran/ayahs.json", import.meta.url), "utf8"),
) as Ayah[];
const words = (t: string) => t.split(/\s+/).filter((w) => plainWord(w));
const passage = (s: number, from = 1, to = 999) =>
  ayahs.filter((a) => a.surah === s && a.ayah >= from && a.ayah <= to);
/** The passage as shown, and as recognition writes it. */
const text = (s: number, from?: number, to?: number) => {
  const p = passage(s, from, to);
  return {
    shown: p.flatMap((a) => words(a.textUthmani)),
    said: p.flatMap((a) => words(a.textSimple)),
  };
};
let clock = 0;
const heard = (ws: string[]): Heard[] =>
  ws.map((w) => {
    clock += 0.5;
    return { w, t0: clock, t1: clock + 0.4 };
  });
/** Says these words in parts of a few words, as they arrive while reciting. */
function recite(a: LiveAligner, ws: string[], part = 4) {
  for (let i = 0; i < ws.length; i += part) a.add(heard(ws.slice(i, i + part)));
}
const mistakes = (a: LiveAligner) => a.states.filter((x) => x === "wrong" || x === "missing").length;

describe("the words of the Quran in both spellings", () => {
  it("an ayah recited right is right, all through the Quran", () => {
    let missed = 0;
    let all = 0;
    for (const a of ayahs) {
      const r = align(words(a.textSimple), words(a.textUthmani));
      all += r.states.length;
      missed += r.states.filter((x) => x !== "ok").length;
    }
    expect(all).toBeGreaterThan(77_000);
    expect(missed).toBeLessThan(20);
  }, 60_000);

  it("keeps different words different", () => {
    for (const [x, y] of [
      ["تعلمون", "يعلمون"],
      ["وما", "مما"],
      ["قال", "قالت"],
      ["عليهم", "عليكم"],
      ["الليل", "الذين"],
      ["رأى", "ربي"],
    ])
      expect(sameWord(x!, y!), `${x} / ${y}`).toBe(false);
  });

  it("takes the two spellings of a word for one", () => {
    for (const [x, y] of [
      ["الليل", "ٱلَّيْلِ"],
      ["شيئا", "شَيْـًٔا"],
      ["رأى", "رَءَا"],
      ["جاءوا", "جَآءُو"],
      ["الصلاة", "ٱلصَّلَوٰةَ"],
      ["آمنوا", "ءَامَنُوا۟"],
    ])
      expect(sameWord(x!, y!), `${x} / ${y}`).toBe(true);
  });
});

describe("following a recitation", () => {
  const cases: [string, number, number?, number?][] = [
    ["a short surah", 112],
    ["a surah full of the same ayah", 55],
    ["the page of Ayat al-Kursi", 2, 253, 256],
    ["a surah of short ayahs", 77],
  ];
  for (const [name, s, from, to] of cases)
    it(`${name}: every word right, no mistake on the way`, () => {
      const { shown, said } = text(s, from, to);
      for (const part of [1, 3, 7]) {
        const a = new LiveAligner(shown);
        let bad = 0;
        for (let i = 0; i < said.length; i += part) {
          a.add(heard(said.slice(i, i + part)));
          bad = Math.max(bad, mistakes(a));
        }
        expect(bad, `parts of ${part}`).toBeLessThanOrEqual(1);
        a.settleAll();
        expect(mistakes(a), `parts of ${part}`).toBe(0);
        expect(a.reachedEnd()).toBe(true);
      }
    });

  it("a word changed and an ayah left out are the only mistakes", () => {
    const { shown } = text(78, 1, 12);
    const p = passage(78, 1, 12);
    const said = p.flatMap((x) => (x.ayah === 7 ? [] : words(x.textSimple)));
    const at = said.indexOf(words(p[3]!.textSimple)[1]!);
    said[at] = "يؤمنون";
    const a = new LiveAligner(shown);
    recite(a, said);
    a.settleAll();
    const first = p.slice(0, 6).flatMap((x) => words(x.textUthmani)).length;
    const seventh = words(p[6]!.textUthmani).length;
    a.states.forEach((x, i) => {
      if (i >= first && i < first + seventh) expect(x).toBe("missing");
      else if (i === first - 1 || x === "ok") return;
      else expect([i, x]).toEqual([p.slice(0, 3).flatMap((y) => words(y.textUthmani)).length + 1, "wrong"]);
    });
  });

  it("words said again to join them to what follows are not mistakes", () => {
    const { shown, said } = text(67, 1, 5);
    for (let at = 6; at < said.length - 6; at += 5) {
      const a = new LiveAligner(shown);
      recite(a, said.slice(0, at));
      a.add(heard(said.slice(at - 3, at + 4)));
      recite(a, said.slice(at + 4));
      a.settleAll();
      expect(mistakes(a), `again at ${at}`).toBeLessThanOrEqual(1);
      expect(a.reachedEnd()).toBe(true);
    }
  });

  it("the words said around a recitation are not part of it", () => {
    const { shown, said } = text(112, 1, 4);
    const a = new LiveAligner(shown);
    a.add(heard("أعوذ بالله من الشيطان الرجيم".split(" ")));
    expect(a.begun).toBe(false);
    a.add(heard("بسم الله الرحمن الرحيم".split(" ")));
    expect(a.begun).toBe(false);
    recite(a, said);
    a.add(heard("صدق الله العظيم".split(" ")));
    a.settleAll();
    expect(mistakes(a)).toBe(0);
    // In al-Fatihah the basmala is the first ayah.
    const f = text(1);
    expect(withoutFormulas(f.said, f.shown)).toEqual(f.said);
  });

  it("parts answered in any order give the same place", () => {
    const { shown, said } = text(36, 1, 12);
    const parts: Heard[][] = [];
    for (let i = 0; i < said.length; i += 5) parts.push(heard(said.slice(i, i + 5)));
    const a = new LiveAligner(shown);
    // Every part but the first of each four comes late.
    for (let i = 0; i < parts.length; i += 4)
      for (const j of [0, 3, 1, 2]) if (parts[i + j]) a.add(parts[i + j]!);
    a.settleAll();
    expect(mistakes(a)).toBe(0);
    expect(a.reachedEnd()).toBe(true);
  });

  it("a part that could not be checked is not a mistake", () => {
    const { shown, said } = text(36, 1, 12);
    const a = new LiveAligner(shown);
    const from = heard(said.slice(0, 10));
    a.add(from);
    const lost = heard(said.slice(10, 16));
    a.gap(lost[0]!.t0, lost[5]!.t1);
    recite(a, said.slice(16));
    a.settleAll();
    const missing = a.states.flatMap((x, i) => (x === "missing" ? [i] : []));
    expect(missing.length).toBeGreaterThan(0);
    expect(missing.every((i) => a.unsure(i))).toBe(true);
  });

  it("goes on later from where it was left, with its mistakes", () => {
    const { shown, said } = text(78, 1, 20);
    const a = new LiveAligner(shown);
    const first = [...said.slice(0, 20)];
    first[6] = "يؤمنون";
    recite(a, first);
    const kept = JSON.parse(JSON.stringify(a.snapshot())) as ReturnType<LiveAligner["snapshot"]>;
    const b = new LiveAligner(shown);
    expect(b.restore(kept)).toBe(true);
    expect(b.states).toEqual(a.states);
    recite(b, said.slice(20));
    b.settleAll();
    expect(b.reachedEnd()).toBe(true);
    expect(mistakes(b)).toBe(1);
    expect(new LiveAligner(shown.slice(1)).restore(kept)).toBe(false);
  });
});
