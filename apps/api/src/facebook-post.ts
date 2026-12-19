/**
 * Picture posts on the site's Facebook page (owner request 2026-12-19): three a day, each from a
 * different kind, the pictures and captions made beforehand by apps/website/scripts/social-posts.ts
 * from the site's own data (/social/posts.json). Runs with the hourly cron; each slot posts once a
 * day, within three hours of its time. Nothing is sent until FB_PAGE_TOKEN (the page's access
 * token, a secret set in Cloudflare) exists.
 */
import { SITE } from "./watch";

type Fetcher = (input: Request | string, init?: RequestInit) => Promise<Response>;
interface Store {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}
export interface FacebookEnv {
  WATCH?: Store;
  FB_PAGE_TOKEN?: string;
}
export interface SocialPost {
  id: string;
  kind: "ayah" | "dua" | "hadith" | "dhikr";
  image: string;
  caption: string;
}

/** UTC hours: 6 in the morning, noon and 6 in the evening in Cairo (11, 17 and 23 in Hanoi). */
export const SLOTS = [
  { hour: 4, kinds: ["ayah"] },
  { hour: 10, kinds: ["hadith", "dhikr"] },
  { hour: 16, kinds: ["dua"] },
] as const;
const GRAPH = "https://graph.facebook.com/v23.0";

const dayNumber = (now: Date) => Math.floor(now.getTime() / 86_400_000);

/** The slot due now (within three hours of its time), if any. */
export function dueSlot(now: Date): number | null {
  const h = now.getUTCHours();
  const i = SLOTS.findIndex((s) => h >= s.hour && h < s.hour + 3);
  return i < 0 ? null : i;
}

/** The day's post for a slot: each kind's list is gone through in order, a step a day. */
export function pick(posts: SocialPost[], slot: number, now: Date): SocialPost | null {
  const kinds: readonly string[] = SLOTS[slot]!.kinds;
  const pool = posts.filter((p) => kinds.includes(p.kind));
  return pool.length ? pool[dayNumber(now) % pool.length]! : null;
}

export async function postToFacebook(
  env: FacebookEnv,
  now: Date,
  upstream: Fetcher = fetch,
): Promise<"posted" | "skipped"> {
  const token = env.FB_PAGE_TOKEN?.trim();
  if (!token || !env.WATCH) return "skipped";
  const slot = dueSlot(now);
  if (slot === null) return "skipped";
  const mark = `fb_post_${now.toISOString().slice(0, 10)}_${slot}`;
  if (await env.WATCH.get(mark)) return "skipped";
  const res = await upstream(`${SITE}/social/posts.json`);
  if (!res.ok) throw new Error(`social_http_${res.status}`);
  const post = pick((await res.json()) as SocialPost[], slot, now);
  if (!post) return "skipped";
  // Marked first: a failed or slow answer must never lead to the same picture twice.
  await env.WATCH.put(mark, post.id, { expirationTtl: 3 * 86_400 });
  const sent = await upstream(`${GRAPH}/me/photos`, {
    method: "POST",
    body: new URLSearchParams({ url: `${SITE}${post.image}`, message: post.caption, access_token: token }),
  });
  if (!sent.ok) {
    const why = ((await sent.json().catch(() => null)) as { error?: { message?: string } } | null)?.error
      ?.message;
    throw new Error(`facebook_http_${sent.status}${why ? `: ${why.slice(0, 200)}` : ""}`);
  }
  return "posted";
}

/** The page's first post (owner request 2026-12-19), with the site's share picture. */
export const INTRO = [
  "كنوز المحراب: موقع إسلامي مجاني بالعربية والإنجليزية.",
  "",
  "فيه المصحف كاملًا للقراءة والاستماع بأصوات كبار القرّاء، والتفسير الميسّر، ومواقيت الصلاة، والأذكار، وأحاديث صحيح البخاري وصحيح مسلم والأربعين النووية، ودروس التجويد مع فاحص للتلاوة، وبرنامج للحفظ والتسميع.",
  "",
  "وهنا على الصفحة: كل يوم آية، وحديث أو ذكر، ودعاء من القرآن.",
  "",
  `${SITE}`,
].join("\n");

/**
 * POST /fb/intro: posts INTRO once ever (a KV mark); later calls do nothing, so the address
 * needs no secret.
 */
export async function postIntro(env: FacebookEnv, upstream: Fetcher = fetch): Promise<Response> {
  const token = env.FB_PAGE_TOKEN?.trim();
  if (!token || !env.WATCH) return Response.json({ ok: false, error: "not_configured" }, { status: 503 });
  if (await env.WATCH.get("fb_intro"))
    return Response.json({ ok: false, error: "already_posted" }, { status: 409 });
  await env.WATCH.put("fb_intro", new Date().toISOString());
  const sent = await upstream(`${GRAPH}/me/photos`, {
    method: "POST",
    body: new URLSearchParams({ url: `${SITE}/brand/og-ar.png`, message: INTRO, access_token: token }),
  });
  const body = (await sent.json().catch(() => null)) as { id?: string; error?: { message?: string } } | null;
  if (!sent.ok)
    return Response.json(
      { ok: false, error: body?.error?.message?.slice(0, 300) ?? sent.status },
      { status: 502 },
    );
  return Response.json({ ok: true, id: body?.id ?? null });
}
