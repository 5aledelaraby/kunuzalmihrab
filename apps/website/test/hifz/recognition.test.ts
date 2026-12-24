import { describe, expect, it } from "vitest";
import { Phrases, type Result } from "../../src/scripts/hifz/recognition";

const ahead = () => ({ heard: [], words: [] });
/** Reads texts as Safari gives them: [milliseconds, text, final?] of its one result, or of result `i`. */
function read(steps: [number, string, boolean?, number?][]) {
  const p = new Phrases();
  const results: Result[] = [];
  const sure: string[] = [];
  let interim: string[] = [];
  for (const [at, text, isFinal = false, i = 0] of steps) {
    results[i] = { isFinal, length: 1, 0: { transcript: text } };
    const r = p.read(i, results, ahead, at);
    sure.push(...r.sure);
    interim = r.interim;
  }
  return { said: [...sure, ...interim].join(" "), interim: interim.join(" ") };
}

describe("Safari's text of what is said", () => {
  it("grows word by word, and each word is given once", () => {
    const r = read([
      [0, "قل"],
      [300, "قل هو"],
      [600, "قل هو الله"],
      [900, "قل هو الله احد"],
    ]);
    expect(r.said).toBe("قل هو الله احد");
    expect(r.interim).toBe("قل هو الله احد");
  });

  it("begins afresh after a pause with the next words only", () => {
    const r = read([
      [0, "قل هو الله احد"],
      [2000, "الله"],
      [2300, "الله الصمد"],
      [4500, "لم"],
      [4800, "لم يلد ولم يولد"],
    ]);
    expect(r.said).toBe("قل هو الله احد الله الصمد لم يلد ولم يولد");
    expect(r.interim).toBe("لم يلد ولم يولد");
  });

  it("the final text may hold everything again, or only the last words", () => {
    const start: [number, string][] = [
      [0, "قل اعوذ برب الفلق"],
      [2000, "من شر"],
      [2300, "من شر ما خلق"],
    ];
    const all = "قل اعوذ برب الفلق من شر ما خلق";
    expect(read([...start, [2600, all, true]]).said).toBe(all);
    expect(read([...start, [2600, "من شر ما خلق", true]]).said).toBe(all);
  });

  it("a word it corrects while it is being said is not given twice", () => {
    const r = read([
      [0, "قل اعوذ برب"],
      [200, "قل اعوذ برب الفلك"],
      [400, "قل اعوذ برب الفلق"],
      [700, "قل اعوذ برب الفلق من"],
    ]);
    expect(r.said).toBe("قل اعوذ برب الفلق من");
  });

  it("a result never confirmed is kept when the next one begins", () => {
    const r = read([
      [0, "قل هو الله احد"],
      [1500, "الله الصمد", false, 1],
    ]);
    expect(r.said).toBe("قل هو الله احد الله الصمد");
  });

  it("words given already are not given again to the next recitation", () => {
    const p = new Phrases();
    const one = (t: string): Result[] => [{ isFinal: false, length: 1, 0: { transcript: t } }];
    p.read(0, one("لم يولد"), ahead, 0);
    expect(p.rest()).toEqual(["لم", "يولد"]);
    expect(p.read(0, one("لم يولد قل اعوذ"), ahead, 300).interim).toEqual(["قل", "اعوذ"]);
    expect(p.read(0, one("برب الفلق"), ahead, 2500)).toEqual({
      sure: ["قل", "اعوذ"],
      interim: ["برب", "الفلق"],
    });
  });
});
