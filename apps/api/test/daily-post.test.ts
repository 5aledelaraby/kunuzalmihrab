import { describe, expect, it } from "vitest";
import { dailyText, dayOfYear, postDailyAyah } from "../src/daily-post";

const store = () => {
  const m = new Map<string, string>();
  return {
    m,
    get: async (k: string) => m.get(k) ?? null,
    put: async (k: string, v: string) => void m.set(k, v),
  };
};
const ayah = { key: "2:255", surah: 2, ayah: 255, surahAr: "البقرة", text: "ٱللَّهُ لَآ إِلَـٰهَ إِلَّا هُوَ" };

describe("daily ayah on Telegram", () => {
  it("counts the day of the year as the homepage does", () => {
    expect(dayOfYear(new Date("2026-01-01T10:00:00Z"))).toBe(1);
    expect(dayOfYear(new Date("2026-12-31T10:00:00Z"))).toBe(365);
  });

  it("writes the ayah, its place and its link", () => {
    const t = dailyText(ayah);
    expect(t).toContain("﴿ٱللَّهُ لَآ إِلَـٰهَ إِلَّا هُوَ﴾");
    expect(t).toContain("[سورة البقرة: ٢٥٥]");
    expect(t).toContain("https://kunuzalmihrab.com/ar/quran/2/255");
  });

  it("posts once a day, after the hour, only when a channel is set", async () => {
    const s = store();
    const sent: string[] = [];
    const up = async (url: Request | string, init?: RequestInit) => {
      const u = String(url);
      if (u.includes("/data/daily/")) return new Response(JSON.stringify(ayah));
      sent.push(String(init?.body));
      return new Response("{}");
    };
    const env = { WATCH: s, TELEGRAM_BOT_TOKEN: "t", TELEGRAM_CHANNEL: "@kunuz" };
    expect(await postDailyAyah({ ...env, TELEGRAM_CHANNEL: "" }, new Date("2026-03-01T06:17:00Z"), up)).toBe(
      "skipped",
    );
    expect(await postDailyAyah(env, new Date("2026-03-01T04:17:00Z"), up)).toBe("skipped");
    expect(await postDailyAyah(env, new Date("2026-03-01T05:17:00Z"), up)).toBe("posted");
    expect(await postDailyAyah(env, new Date("2026-03-01T06:17:00Z"), up)).toBe("skipped");
    expect(sent).toHaveLength(1);
    expect(JSON.parse(sent[0]!).chat_id).toBe("@kunuz");
  });
});
