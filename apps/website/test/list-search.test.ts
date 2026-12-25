import { describe, expect, it } from "vitest";
import { inList, listQuery, listText } from "../src/lib/list-search";

const finds = (entry: string, typed: string) => inList(listText(entry), listQuery(typed));

describe("finding an entry of a long list", () => {
  it.each([
    ["الصَّبْر", "صبر"],
    ["بر الوالدين", "الوالدين"],
    ["بر الوالدين", "والدين"],
    ["أصحاب الكهف", "اصحاب"],
    ["كتاب الصلاة", "صلاه"],
    ["القاهرة الجديدة والتجمع الخامس", "تجمع"],
    ["٥ كتاب الغسل", "5"],
    ["5 كتاب الغسل", "٥"],
    ["Bakara Suresi · Âl-i İmrân", "al imran"],
    ["Ar-Rahman", "rahman"],
    ["古兰经中的忍耐", "忍耐"],
    ["ความอดทน", "อดทน"],
    ["সবর ও ধৈর্য", "ধৈর্য"],
    ["Абу Бакр", "бакр"],
  ])("%s is found by «%s»", (entry, typed) => expect(finds(entry, typed)).toBe(true));

  it.each([
    ["١٥ كتاب الاستسقاء", "5"],
    ["كتاب الزكاة", "صلاة"],
    ["الإسكندرية", "كندر"],
  ])("%s is not found by «%s»", (entry, typed) => expect(finds(entry, typed)).toBe(false));

  it("shows everything while nothing is typed", () => expect(finds("الصبر", "  ")).toBe(true));
});
