/**
 * Hourly site watch (Cron Trigger in wrangler.production.jsonc), adapted from vicuna-eg.com.
 * Opens a few public addresses of the live site. When something fails, the owner gets one Telegram
 * message, then at most one a day while it lasts, and one when everything works again. Nothing is
 * sent while all is well. State lives in the site_watch table (migration 0009).
 */
type Fetcher = (input: Request | string, init?: RequestInit) => Promise<Response>;
interface WatchDb {
  prepare(sql: string): {
    bind(...values: unknown[]): { run(): Promise<unknown>; first<T>(): Promise<T | null> };
  };
}
export interface WatchEnv {
  DB: WatchDb;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
}

export const SITE = "https://kunuzalmihrab.com";
export const CHECKS = [
  { name: "الصفحة الرئيسية", path: "/ar", expect: "كنوز المحراب" },
  { name: "صفحة سورة الفاتحة", path: "/ar/quran/1", expect: "ٱلْحَمْدُ" },
  { name: "الـ API وقاعدة البيانات", path: "/v1/health", expect: '"status":"ok"' },
] as const;
export const ALERT_EVERY_MS = 24 * 60 * 60 * 1000;

/** Names of the checks that failed: an error, a timeout, a status other than 200, or missing text. */
export async function failedChecks(upstream: Fetcher, timeoutMs = 15_000): Promise<string[]> {
  const results = await Promise.all(
    CHECKS.map(async (c) => {
      try {
        const res = await upstream(`${SITE}${c.path}`, {
          headers: { "user-agent": "kunuz-site-watch" },
          redirect: "manual",
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (res.status !== 200) return `${c.name} (${res.status})`;
        return (await res.text()).includes(c.expect) ? null : `${c.name} (محتوى ناقص)`;
      } catch {
        return `${c.name} (لا يرد)`;
      }
    }),
  );
  return results.filter((r): r is string => r !== null);
}

async function getState(db: WatchDb, key: string): Promise<string | null> {
  return (
    (await db.prepare("SELECT value FROM site_watch WHERE key = ?").bind(key).first<{ value: string }>())
      ?.value ?? null
  );
}
async function setState(db: WatchDb, key: string, value: string) {
  await db
    .prepare(
      "INSERT INTO site_watch (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    )
    .bind(key, value)
    .run();
}

/** One run of the watch. Returns what it sent, for tests and logs. */
export async function runWatch(
  env: WatchEnv,
  now: Date,
  upstream: Fetcher = fetch,
): Promise<"alert" | "recovered" | "none"> {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return "none";
  const failed = await failedChecks(upstream);
  const failing = (await getState(env.DB, "failing")) === "1";
  const lastAlert = Number((await getState(env.DB, "last_alert")) ?? 0);
  const send = async (text: string) => {
    const res = await upstream(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text, disable_web_page_preview: true }),
    });
    if (!res.ok) throw new Error(`telegram_http_${res.status}`);
  };
  if (failed.length > 0) {
    await setState(env.DB, "failing", "1");
    if (failing && now.getTime() - lastAlert < ALERT_EVERY_MS) return "none";
    await send(["⚠️ كنوز المحراب فيه مشكلة:", ...failed.map((f) => `• ${f}`), "", SITE].join("\n"));
    await setState(env.DB, "last_alert", String(now.getTime()));
    return "alert";
  }
  if (failing) {
    await setState(env.DB, "failing", "0");
    await send(`✅ كنوز المحراب رجع يشتغل طبيعي.\n${SITE}`);
    return "recovered";
  }
  return "none";
}
