import { describe, expect, it } from "vitest";
import { matchReciter, reciterIndex, reciterQuery } from "../src/lib/reciter-search";

const hafs = ["حفص عن عاصم — مرتل", "Rewayat Hafs A'n Assem - Murattal"];
const minshawi = reciterIndex(["محمد صديق المنشاوي", "Mohammed Siddiq Al-Minshawi"], hafs);
const basit = reciterIndex(
  ["عبد الباسط عبد الصمد", "Abdulbasit Abdulsamad"],
  ["ورش عن نافع — مجود", "Rewayat Warsh A'n Nafi' - Mojawwad"],
);
const ahmad = reciterIndex(["أحمد بن علي العجمي", "Ahmad Al-Ajmy"], hafs);
const husary = reciterIndex(["محمود خليل الحصري", "Mahmoud Khalil Al-Hussary"], hafs);
const taha = reciterIndex(["طه الفشني", null], hafs);

const match = (index: typeof ahmad, typed: string) => matchReciter(index, reciterQuery(typed));

describe("finding a reciter", () => {
  it.each([
    [minshawi, "منشاوي"],
    [minshawi, "المنشاوى"],
    [minshawi, "الْمِنْشَاوِي"],
    [minshawi, "المنشاوی"], // Persian ye
    [minshawi, "al minshawi"],
    [minshawi, "El-Minshawy"],
    [basit, "عبدالباسط"],
    [basit, "الباسط"],
    [basit, "abdul basit"],
    [ahmad, "احمد"],
    [ahmad, "أحمد العجمى"],
    [ahmad, "ajmi"],
    [husary, "الحصرى"],
    [husary, "Husary"],
    [husary, "hosari"],
    [taha, "طة"],
  ])("%# finds the name written another way: %s", (index, typed) => {
    expect(match(index, typed)).toBeGreaterThan(0);
  });

  it("puts names that begin with the words before names that only hold them", () => {
    expect(match(ahmad, "عج")).toBe(2);
    expect(match(ahmad, "جمي")).toBe(1);
    // The riwayah finds the reciter too, after the names.
    expect(match(basit, "ورش")).toBe(1);
    expect(match(basit, "عبد الباسط مجود")).toBe(2);
  });

  it("needs every word, and leaves the others out", () => {
    expect(match(minshawi, "محمد الحصري")).toBe(0);
    expect(match(ahmad, "منشاوي")).toBe(0);
    expect(match(basit, "عبد الباسط مرتل")).toBe(0);
  });
});
