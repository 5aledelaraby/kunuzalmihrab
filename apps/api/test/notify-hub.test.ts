/** Notification hub (src/notify-hub.ts): instant messages up to a limit, then summaries. */
import { describe, expect, it } from "vitest";
import { Hub, LIMIT_PER_MINUTE, SUMMARY_EVERY_MS } from "../src/notify-hub";

function setup() {
  const data = new Map<string, unknown>();
  let alarm: number | null = null;
  const sent: string[] = [];
  let t = Date.UTC(2026, 11, 11, 3, 0, 0);
  const hub = new Hub(
    {
      get: async <T>(k: string) => data.get(k) as T | undefined,
      put: async (k, v) => void data.set(k, v),
      getAlarm: async () => alarm,
      setAlarm: async (at) => void (alarm = at),
    },
    async (text) => void sent.push(text),
    () => t,
  );
  return {
    hub,
    sent,
    data,
    alarm: () => alarm,
    clearAlarm: () => (alarm = null),
    tick: (ms: number) => (t += ms),
  };
}

describe("notification hub", () => {
  it("sends each event at once and adds the visit totals", async () => {
    const s = setup();
    await s.hub.handle({ text: "visit", kind: "visit", isNew: true });
    await s.hub.handle({ text: "visit", kind: "visit" });
    expect(s.sent).toHaveLength(2);
    expect(s.sent[1]).toContain("📊 اليوم: ٢ زيارة (١ زائر جديد)");
  });

  it("gathers events past the limit into one summary", async () => {
    const s = setup();
    for (let i = 0; i < LIMIT_PER_MINUTE + 30; i++)
      await s.hub.handle({
        text: "v",
        kind: "visit",
        isNew: i % 2 === 0,
        place: i % 3 ? "مصر" : "السعودية",
        label: "سورة يس",
      });
    await s.hub.handle({ text: "p", kind: "play", label: "يس — مشاري العفاسي" });
    expect(s.sent).toHaveLength(LIMIT_PER_MINUTE);
    expect(s.alarm()).not.toBeNull();
    s.tick(SUMMARY_EVERY_MS);
    s.clearAlarm();
    await s.hub.flush();
    const summary = s.sent.at(-1)!;
    expect(summary).toContain("📦 ملخص");
    expect(summary).toContain("٣٠ زيارة");
    expect(summary).toContain("• مصر");
    expect(summary).toContain("• يس — مشاري العفاسي (١)");
    expect(s.data.get("stats")).toMatchObject({ visits: LIMIT_PER_MINUTE + 30 });
  });

  it("always sends contact messages at once", async () => {
    const s = setup();
    for (let i = 0; i < LIMIT_PER_MINUTE + 5; i++) await s.hub.handle({ text: "v", kind: "visit" });
    await s.hub.handle({ text: "رسالة", kind: "message" });
    expect(s.sent.at(-1)).toBe("رسالة");
  });

  it("goes back to instant messages after the summary", async () => {
    const s = setup();
    for (let i = 0; i < LIMIT_PER_MINUTE + 3; i++) await s.hub.handle({ text: "v", kind: "visit" });
    s.tick(SUMMARY_EVERY_MS);
    await s.hub.flush();
    const before = s.sent.length;
    await s.hub.handle({ text: "later", kind: "leave" });
    expect(s.sent.length).toBe(before + 1);
    expect(s.sent.at(-1)).toBe("later");
  });
});
