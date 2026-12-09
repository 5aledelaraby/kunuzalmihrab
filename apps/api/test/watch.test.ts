/** Hourly site watch (src/watch.ts), with the site and Telegram mocked. */
import { describe, expect, it, vi } from "vitest";
import { ALERT_EVERY_MS, CHECKS, runWatch } from "../src/watch";

function memoryDb() {
  const rows = new Map<string, string>();
  return {
    rows,
    prepare: (sql: string) => ({
      bind: (...v: unknown[]) => ({
        run: async () => void rows.set(String(v[0]), String(v[1])),
        first: async <T>() =>
          sql.startsWith("SELECT") && rows.has(String(v[0]))
            ? ({ value: rows.get(String(v[0])) } as T)
            : null,
      }),
    }),
  };
}
function site(healthy: boolean) {
  const sent: string[] = [];
  const upstream = vi.fn(async (input: Request | string, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input.url;
    if (url.startsWith("https://api.telegram.org/")) {
      sent.push((JSON.parse(init?.body as string) as { text: string }).text);
      return new Response("{}");
    }
    const check = CHECKS.find((c) => url.endsWith(c.path));
    return healthy && check ? new Response(`... ${check.expect} ...`) : new Response("down", { status: 503 });
  });
  return { upstream, sent };
}

describe("site watch", () => {
  const env = (db: ReturnType<typeof memoryDb>) => ({
    DB: db,
    TELEGRAM_BOT_TOKEN: "T",
    TELEGRAM_CHAT_ID: "1",
  });

  it("stays quiet while all is well", async () => {
    const db = memoryDb();
    const s = site(true);
    expect(await runWatch(env(db), new Date(), s.upstream)).toBe("none");
    expect(s.sent).toEqual([]);
  });

  it("alerts once, then at most once a day, then says when it is back", async () => {
    const db = memoryDb();
    const t0 = new Date("2026-12-10T00:17:00Z");
    const down = site(false);
    expect(await runWatch(env(db), t0, down.upstream)).toBe("alert");
    expect(down.sent[0]).toContain("⚠️");
    expect(down.sent[0]).toContain("الصفحة الرئيسية (503)");
    expect(await runWatch(env(db), new Date(t0.getTime() + 3_600_000), down.upstream)).toBe("none");
    expect(await runWatch(env(db), new Date(t0.getTime() + ALERT_EVERY_MS), down.upstream)).toBe("alert");
    const up = site(true);
    expect(await runWatch(env(db), new Date(t0.getTime() + ALERT_EVERY_MS + 3_600_000), up.upstream)).toBe(
      "recovered",
    );
    expect(up.sent[0]).toContain("✅");
    expect(await runWatch(env(db), new Date(), up.upstream)).toBe("none");
  });

  it("does nothing without the Telegram bot", async () => {
    const s = site(false);
    expect(await runWatch({ DB: memoryDb() }, new Date(), s.upstream)).toBe("none");
    expect(s.upstream).not.toHaveBeenCalled();
  });
});
