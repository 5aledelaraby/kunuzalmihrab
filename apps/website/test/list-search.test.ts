import { describe, expect, it } from "vitest";
import { matchList, listIndex, listQuery, spokenQuery } from "../src/lib/list-search";

const hafs = ["حفص عن عاصم — مرتل", "Rewayat Hafs A'n Assem - Murattal"];
const minshawi = listIndex(["محمد صديق المنشاوي", "Mohammed Siddiq Al-Minshawi"], hafs);
const basit = listIndex(
  ["عبد الباسط عبد الصمد", "Abdulbasit Abdulsamad"],
  ["ورش عن نافع — مجود", "Rewayat Warsh A'n Nafi' - Mojawwad"],
);
const ahmad = listIndex(["أحمد بن علي العجمي", "Ahmad Al-Ajmy"], hafs);
const husary = listIndex(["محمود خليل الحصري", "Mahmoud Khalil Al-Hussary"], hafs);
const taha = listIndex(["طه الفشني", null], hafs);

const match = (index: typeof ahmad, typed: string) => matchList(index, listQuery(typed));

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

  it("finds a number from its beginning", () => {
    const two = listIndex(["٢. البقرة"]);
    const twelve = listIndex(["١٢. يوسف"]);
    expect(match(two, "2")).toBe(2);
    expect(match(twelve, "٢")).toBe(0);
    expect(match(twelve, "12")).toBe(2);
  });
});

describe("a name said aloud", () => {
  const names = [
    "محمد صديق المنشاوي",
    "محمود خليل الحصري",
    "عبد الباسط عبد الصمد",
    "مشاري راشد العفاسي",
    "ماهر المعيقلي",
    "ياسر الدوسري",
    "عبد الله آل الشيخ",
  ];
  const rows = names.map((n) => listIndex([n]));
  const heard = (...guesses: string[]) => spokenQuery(rows, names, guesses);

  it.each([
    ["الحصري", "الحصري"],
    ["الشيخ الحصري.", "الحصري"],
    ["عبدالباسط", "عبدالباسط"],
    ["الحصاري", "الحصري"],
    ["المعقلي", "المعيقلي"],
    ["ياسر الدسري", "ياسر الدوسري"],
    ["مشاري رشيد العفاسي", "مشاري العفاسي"],
    ["عايز الشيخ محمد المنشاوى", "محمد المنشاوى"],
    ["آل الشيخ", "آل الشيخ"],
  ])("«%s» is looked for as «%s»", (said, text) => {
    expect(heard(said)).toEqual({ text, found: true });
    expect(rows.some((r) => matchList(r, listQuery(text)) > 0)).toBe(true);
  });

  it("takes the guess that is in the list", () => {
    expect(heard("مشروع", "مشاري")).toEqual({ text: "مشاري", found: true });
  });

  it("gives back what is in no name as it was heard", () => {
    expect(heard("أخبار الطقس")).toEqual({ text: "أخبار الطقس", found: false });
  });
});
