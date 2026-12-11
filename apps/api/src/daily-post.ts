/**
 * Daily ayah on the site's Telegram channel (owner request 2026-12-11). Runs with the hourly cron:
 * once a day, from POST_HOUR_UTC on, the day's ayah (the same one as on the homepage,
 * /data/daily/{day}.json) is posted with its surah and ayah number and a link to its page.
 * Nothing is sent until TELEGRAM_CHANNEL (the channel's @name, a plain var in
 * wrangler.production.jsonc) is set and the bot is an admin of that channel.
 */
import { SITE } from "./watch";

type Fetcher = (input: Request | string, init?: RequestInit) => Promise<Response>;
interface Store {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}
export interface DailyEnv {
  WATCH?: Store;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHANNEL?: string;
}
/** 05:17 UTC: 7 in the morning in Cairo, noon in Hanoi. */
export const POST_HOUR_UTC = 5;

export const dayOfYear = (now: Date) =>
  Math.floor(
    (Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) -
      Date.UTC(now.getUTCFullYear(), 0, 0)) /
      86_400_000,
  );

export function dailyText(v: { surah: number; ayah: number; surahAr: string; text: string }): string {
  const n = (x: number) => x.toLocaleString("ar-EG");
  return [
    "📖 آية اليوم",
    "",
    `﴿${v.text.trim()}﴾`,
    `[سورة ${v.surahAr}: ${n(v.ayah)}]`,
    "",
    `التفسير والاستماع: ${SITE}/ar/quran/${v.surah}/${v.ayah}`,
    "",
    "كنوز المحراب",
  ].join("\n");
}

export async function postDailyAyah(
  env: DailyEnv,
  now: Date,
  upstream: Fetcher = fetch,
): Promise<"posted" | "skipped"> {
  const channel = env.TELEGRAM_CHANNEL?.trim();
  if (!env.TELEGRAM_BOT_TOKEN || !channel || !env.WATCH) return "skipped";
  if (now.getUTCHours() < POST_HOUR_UTC) return "skipped";
  const day = dayOfYear(now);
  const mark = `daily_post_${now.getUTCFullYear()}_${day}`;
  if (await env.WATCH.get(mark)) return "skipped";
  const res = await upstream(`${SITE}/data/daily/${day}.json`);
  if (!res.ok) throw new Error(`daily_http_${res.status}`);
  const v = (await res.json()) as { surah: number; ayah: number; surahAr: string; text: string };
  const sent = await upstream(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: channel, text: dailyText(v), disable_web_page_preview: true }),
  });
  if (!sent.ok) throw new Error(`telegram_http_${sent.status}`);
  await env.WATCH.put(mark, "1", { expirationTtl: 3 * 86_400 });
  return "posted";
}
