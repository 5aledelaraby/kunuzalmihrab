/**
 * Under each QuranReflect reflection, for visitors signed in with Quran ID: like it (scope "post"),
 * read and write comments (scope "comment") and follow its author (scope "user"). Loaded by
 * scripts/ayah-extras.ts only for signed-in visitors.
 */
import { api, can, decodeEntities, me, signIn, SignedOut } from "../lib/qid";

const ar = () => document.documentElement.lang === "ar";
const tr = (a: string, e: string) => (ar() ? a : e);
const num = (x: number) => x.toLocaleString(ar() ? "ar-EG" : "en");

export interface ReflectPost {
  id?: number;
  authorId?: string;
  likesCount?: number;
  commentsCount?: number;
}
interface QrComment {
  body?: string;
  author?: { firstName?: string; lastName?: string; username?: string };
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) {
  const x = document.createElement(tag);
  if (cls) x.className = cls;
  if (text !== undefined) x.textContent = text;
  return x;
}
const button = (text: string) => {
  const b = el("button", "btn qr-btn", text);
  b.type = "button";
  return b;
};
const authorName = (a?: QrComment["author"]) =>
  [a?.firstName, a?.lastName].filter(Boolean).join(" ") || a?.username || "";

/** Asks to sign in again when this sign-in predates the scope. */
function needsScope(into: HTMLElement) {
  const p = el(
    "p",
    "qa-by",
    tr(
      "لتفعيل هذه الخاصية، سجّل الدخول بحساب Quran ID مرة أخرى. ",
      "To use this, sign in with Quran ID again. ",
    ),
  );
  const b = button(tr("الدخول", "Sign in"));
  b.addEventListener("click", signIn);
  p.append(b);
  into.append(p);
}

function commentItem(c: QrComment) {
  const item = el("div", "qr-comment");
  const body = el("p", "", decodeEntities(c.body ?? ""));
  body.dir = "auto";
  item.append(body);
  const who = authorName(c.author);
  if (who) item.append(el("p", "qa-by", `— ${who}`));
  return item;
}

async function openComments(post: ReflectPost, holder: HTMLElement, counter: HTMLButtonElement) {
  const shown = holder.querySelector(".qr-comments");
  if (shown) {
    shown.remove();
    counter.setAttribute("aria-expanded", "false");
    return;
  }
  counter.setAttribute("aria-expanded", "true");
  const box = el("div", "qr-comments", "…");
  holder.append(box);
  const m = await me();
  try {
    const r = await api<{ comments?: QrComment[]; data?: QrComment[] | { comments?: QrComment[] } }>(
      "GET",
      `/qr/v1/posts/${post.id}/comments`,
    );
    const d = r.data;
    const list = d.comments ?? (Array.isArray(d.data) ? d.data : d.data?.comments) ?? [];
    box.replaceChildren(...list.map(commentItem));
  } catch (e) {
    if (e instanceof SignedOut) return void box.remove();
    box.replaceChildren();
  }
  if (!can(m, "comment")) return needsScope(box);
  const form = el("form", "note-form");
  const area = el("textarea");
  area.rows = 2;
  area.maxLength = 8000;
  area.dir = "auto";
  area.placeholder = tr("اكتب تعليقك…", "Write a comment…");
  area.setAttribute("aria-label", tr("تعليق", "Comment"));
  const send = el("button", "btn", tr("إرسال", "Send"));
  send.type = "submit";
  const msg = el("p", "qa-by");
  msg.setAttribute("role", "status");
  form.append(area, send, msg);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = area.value.trim();
    if (!text) return;
    send.disabled = true;
    try {
      const r = await api<{ comment?: QrComment }>("POST", "/qr/v1/comments", {
        postId: post.id,
        body: text,
        isPrivate: false,
      });
      if (r.status < 300) {
        const name = (await me()).name ?? "";
        form.before(commentItem(r.data.comment ?? { body: text, author: { firstName: name } }));
        area.value = "";
        msg.textContent = "";
        post.commentsCount = (post.commentsCount ?? 0) + 1;
        counter.textContent = `${tr("التعليقات", "Comments")} (${num(post.commentsCount)})`;
      } else msg.textContent = tr("تعذّر الإرسال الآن.", "Could not be sent now.");
    } catch {
      msg.textContent = tr("تعذّر الإرسال الآن.", "Could not be sent now.");
    } finally {
      send.disabled = false;
    }
  });
  box.append(form);
}

/** Adds the actions row under one reflection. */
export function attach(item: HTMLElement, post: ReflectPost): void {
  if (!post.id) return;
  const row = el("div", "note-actions qr-actions");

  let liked = false;
  const like = button(`${tr("أعجبني", "Like")} (${num(post.likesCount ?? 0)})`);
  like.setAttribute("aria-pressed", "false");
  like.addEventListener("click", async () => {
    const m = await me();
    if (!can(m, "post")) return needsScope(row);
    like.disabled = true;
    try {
      const r = await api<{
        liked?: boolean;
        isLiked?: boolean;
        data?: { liked?: boolean; isLiked?: boolean };
      }>("POST", `/qr/v1/posts/${post.id}/toggle-like`, {});
      if (r.status < 300) {
        const d = r.data;
        const now = d.liked ?? d.isLiked ?? d.data?.liked ?? d.data?.isLiked ?? !liked;
        if (now !== liked) post.likesCount = Math.max(0, (post.likesCount ?? 0) + (now ? 1 : -1));
        liked = now;
        like.setAttribute("aria-pressed", String(liked));
        like.textContent = `${liked ? tr("أعجبك", "Liked") : tr("أعجبني", "Like")} (${num(post.likesCount ?? 0)})`;
      }
    } catch {
      // stays as it was
    } finally {
      like.disabled = false;
    }
  });

  const comments = button(`${tr("التعليقات", "Comments")} (${num(post.commentsCount ?? 0)})`);
  comments.setAttribute("aria-expanded", "false");
  comments.addEventListener("click", () => void openComments(post, item, comments));

  row.append(like, comments);

  if (post.authorId && /^[0-9a-fA-F-]{36}$/.test(post.authorId)) {
    let following = false;
    const follow = button(tr("متابعة الكاتب", "Follow the author"));
    follow.setAttribute("aria-pressed", "false");
    follow.addEventListener("click", async () => {
      const m = await me();
      if (!can(m, "user")) return needsScope(row);
      follow.disabled = true;
      try {
        const r = await api<{ isFollowing?: boolean; following?: boolean; data?: { isFollowing?: boolean } }>(
          "POST",
          `/qr/v1/users/${post.authorId}/toggle-follow`,
          {},
        );
        if (r.status < 300) {
          const d = r.data;
          following = d.isFollowing ?? d.following ?? d.data?.isFollowing ?? !following;
          follow.setAttribute("aria-pressed", String(following));
          follow.textContent = following
            ? tr("تتابعه", "Following")
            : tr("متابعة الكاتب", "Follow the author");
        }
      } catch {
        // stays as it was
      } finally {
        follow.disabled = false;
      }
    });
    row.append(follow);
  }
  item.append(row);
}
