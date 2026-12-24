/**
 * «ملاحظاتي»: private notes on an ayah, kept in the visitor's Quran.com account (Quran ID, scope
 * "note"), so they appear in Quran.com's apps too. A note can also be published as a reflection on
 * QuranReflect (scope "post"), when the visitor ticks the box for it.
 *
 * Only for visitors signed in here: the «⋯» menu of an ayah gets «ملاحظاتي», and an ayah that
 * already has notes gets a «ملاحظاتي (n)» button. Nobody else makes any request.
 */
import { api, can, decodeEntities, hint, me, signIn, SignedOut, type Me } from "../lib/qid";
import { uiNumber } from "../lib/ui-text";
import { isArabic as ar, tr } from "./ayah-tools-text";

const num = (x: number) => uiNumber(x);

interface Note {
  id: string;
  body: string;
  createdAt?: string;
  ranges?: string[];
  attachedEntities?: { entityType?: string }[];
}

let who: Promise<Me> | null = null;
const signedIn = () => (hint() ? (who ??= me()) : Promise.resolve<Me>({ enabled: false, signedIn: false }));

function ayahOf(key: string): HTMLElement | null {
  const [s, a] = key.split(":");
  return document.getElementById(`v${s}-${a}`);
}

/** A «ملاحظاتي (n)» button on an ayah's tools (or its count updated). */
function noteButton(key: string, count: number) {
  const tools = ayahOf(key)?.querySelector<HTMLElement>(".ayah-tools");
  if (!tools) return;
  let b = tools.querySelector<HTMLButtonElement>("[data-notes]");
  if (count <= 0) {
    b?.remove();
    return;
  }
  if (!b) {
    b = document.createElement("button");
    b.type = "button";
    b.className = "btn extra-btn extra-notes";
    b.dataset.notes = key;
    b.setAttribute("aria-expanded", "false");
    tools.append(b);
  }
  b.textContent = `${tr("ملاحظاتي", "My notes")} (${num(count)})`;
}

/** Counts of the visitor's notes for the ayahs on the page, 30 ayahs a request. */
async function counts() {
  const m = await signedIn();
  if (!m.signedIn || !can(m, "note")) return;
  const bySurah = new Map<number, number[]>();
  document.querySelectorAll<HTMLElement>(".ayah[id^='v']").forEach((el) => {
    const x = /^v(\d+)-(\d+)$/.exec(el.id);
    if (!x) return;
    const list = bySurah.get(Number(x[1])) ?? [];
    list.push(Number(x[2]));
    bySurah.set(Number(x[1]), list);
  });
  for (const [surah, ayahs] of bySurah) {
    ayahs.sort((a, b) => a - b);
    for (let i = 0; i < ayahs.length;) {
      const from = ayahs[i]!;
      let j = i;
      while (j + 1 < ayahs.length && ayahs[j + 1]! - from < 30) j++;
      const to = ayahs[j]!;
      i = j + 1;
      try {
        const r = await api<{ data?: unknown } & Record<string, unknown>>(
          "GET",
          `/v1/notes/count-within-range?from=${surah}:${from}&to=${surah}:${to}`,
        );
        if (r.status !== 200) return;
        const map = (r.data.data ?? r.data) as Record<string, unknown>;
        if (!map || typeof map !== "object") continue;
        for (const [key, v] of Object.entries(map)) {
          const n = typeof v === "number" ? v : Number((v as { total?: number })?.total ?? 0);
          if (/^\d+:\d+$/.test(key) && n > 0) noteButton(key, n);
        }
      } catch (e) {
        if (e instanceof SignedOut) return;
      }
    }
  }
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) {
  const x = document.createElement(tag);
  if (cls) x.className = cls;
  if (text !== undefined) x.textContent = text;
  return x;
}

function relogin(box: HTMLElement) {
  box.replaceChildren(
    el(
      "p",
      "qa-by",
      tr(
        "لتفعيل الملاحظات، سجّل الدخول بحساب Quran ID مرة أخرى.",
        "To turn on notes, sign in with Quran ID again.",
      ),
    ),
  );
  const b = el("button", "btn", tr("الدخول بحساب Quran ID", "Sign in with Quran ID"));
  b.type = "button";
  b.addEventListener("click", signIn);
  box.append(b);
}

function renderNote(key: string, n: Note, list: HTMLElement, m: Me) {
  const item = el("div", "qa note-item");
  const body = el("div", "qa-answer");
  body.dir = "auto";
  for (const line of decodeEntities(n.body).split(/\n+/)) if (line.trim()) body.append(el("p", "", line));
  item.append(body);
  const published = n.attachedEntities?.some((x) => x.entityType === "reflection");
  const meta = el("p", "qa-by");
  const date = n.createdAt ? new Date(n.createdAt) : null;
  meta.textContent = [
    date && !Number.isNaN(date.getTime())
      ? date.toLocaleDateString(ar() ? "ar-EG" : document.documentElement.lang)
      : "",
    published ? tr("منشورة على QuranReflect", "Published on QuranReflect") : "",
  ]
    .filter(Boolean)
    .join(" · ");
  item.append(meta);
  const actions = el("div", "note-actions");
  if (!published && can(m, "post")) {
    const pub = el("button", "btn", tr("انشرها تدبّرًا", "Publish as a reflection"));
    pub.type = "button";
    pub.addEventListener("click", async () => {
      pub.disabled = true;
      try {
        const r = await api<{ data?: { publication?: { status?: string } } }>(
          "POST",
          `/v1/notes/${encodeURIComponent(n.id)}/publish`,
          { body: n.body, ranges: n.ranges?.length ? n.ranges : [`${key}-${key}`] },
        );
        const status = r.data.data?.publication?.status;
        if (r.status === 200 && status !== "failed") {
          pub.remove();
          meta.textContent = tr("منشورة على QuranReflect", "Published on QuranReflect");
        } else {
          pub.disabled = false;
          pub.textContent = tr("تعذّر النشر، حاول مرة أخرى", "Could not publish, try again");
        }
      } catch {
        pub.disabled = false;
      }
    });
    actions.append(pub);
  }
  const del = el("button", "btn", tr("حذف", "Delete"));
  del.type = "button";
  del.addEventListener("click", async () => {
    if (!confirm(tr("حذف هذه الملاحظة؟", "Delete this note?"))) return;
    del.disabled = true;
    try {
      const r = await api("DELETE", `/v1/notes/${encodeURIComponent(n.id)}`);
      if (r.status < 300) {
        item.remove();
        noteButton(key, list.querySelectorAll(".note-item").length);
      } else del.disabled = false;
    } catch {
      del.disabled = false;
    }
  });
  actions.append(del);
  item.append(actions);
  list.append(item);
}

async function openNotes(key: string) {
  const ayah = ayahOf(key);
  if (!ayah) return;
  const shown = ayah.querySelector<HTMLElement>(`.extra-box[data-kind="notes"]`);
  const btn = ayah.querySelector<HTMLButtonElement>("[data-notes]");
  if (shown) {
    // Put away, not thrown away: words typed and not saved yet are still there at the next tap.
    shown.hidden = !shown.hidden;
    btn?.setAttribute("aria-expanded", String(!shown.hidden));
    return;
  }
  const box = el("div", "extra-box tafsir notes-box", "…");
  box.dataset.kind = "notes";
  ayah.append(box);
  btn?.setAttribute("aria-expanded", "true");
  const m = await signedIn();
  if (!m.signedIn) {
    box.remove();
    return;
  }
  if (!can(m, "note")) return relogin(box);

  const list = el("div", "notes-list");
  const form = el("form", "note-form");
  const area = el("textarea");
  area.rows = 3;
  area.maxLength = 10000;
  area.dir = "auto";
  area.placeholder = tr("اكتب ملاحظتك على الآية…", "Write your note on this ayah…");
  area.setAttribute("aria-label", tr("ملاحظة على الآية", "Note on the ayah"));
  const row = el("div", "note-actions");
  let share: HTMLInputElement | null = null;
  if (can(m, "post")) {
    const label = el("label", "note-share");
    share = el("input");
    share.type = "checkbox";
    label.append(
      share,
      ` ${tr("انشرها أيضًا تدبّرًا على QuranReflect", "Also publish it as a reflection on QuranReflect")}`,
    );
    row.append(label);
  }
  const save = el("button", "btn", tr("حفظ", "Save"));
  save.type = "submit";
  row.append(save);
  const msg = el("p", "qa-by");
  msg.setAttribute("role", "status");
  form.append(area, row, msg);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = area.value.trim();
    if (text.length < 6) {
      msg.textContent = tr("اكتب ست حروف على الأقل.", "Write at least six characters.");
      return;
    }
    save.disabled = true;
    msg.textContent = "…";
    try {
      const r = await api<{ data?: Note & { publication?: { status?: string } } }>("POST", "/v1/notes", {
        body: text,
        saveToQR: !!share?.checked,
        ranges: [`${key}-${key}`],
      });
      if (r.status < 300 && r.data.data?.id) {
        renderNote(key, r.data.data, list, m);
        noteButton(key, list.querySelectorAll(".note-item").length);
        area.value = "";
        if (share) share.checked = false;
        const failed = r.data.data.publication?.status === "failed";
        msg.textContent = failed
          ? tr("حُفظت الملاحظة، وتعذّر نشرها الآن.", "Saved; it could not be published now.")
          : tr("حُفظت في حسابك على Quran.com.", "Saved to your Quran.com account.");
      } else msg.textContent = tr("تعذّر الحفظ الآن.", "Could not be saved now.");
    } catch (err) {
      msg.textContent = err instanceof SignedOut ? "" : tr("تعذّر الحفظ الآن.", "Could not be saved now.");
    } finally {
      save.disabled = false;
    }
  });

  try {
    const r = await api<{ data?: Note[] }>("GET", `/v1/notes/by-verse/${key}`);
    box.replaceChildren(list, form);
    if (r.status === 403) return relogin(box);
    for (const n of r.data.data ?? []) renderNote(key, n, list, m);
  } catch (err) {
    if (err instanceof SignedOut) box.remove();
    else box.replaceChildren(list, form);
  }
  area.focus();
}

document.addEventListener("click", (e) => {
  const t = e.target as Element | null;
  const b = t?.closest<HTMLElement>("[data-notes], [data-ayah-notes]");
  if (!b) return;
  const key = b.dataset.notes ?? b.dataset.ayahNotes ?? "";
  b.closest("details")?.removeAttribute("open");
  if (/^\d+:\d+$/.test(key)) void openNotes(key);
});

/** «ملاحظاتي» in the «⋯» menu, after scripts/ayah-menu.ts has filled it. */
document.addEventListener(
  "toggle",
  (e) => {
    const d = e.target as HTMLElement;
    if (!(d instanceof HTMLDetailsElement) || !d.open || !d.matches("details.ab-more") || !hint()) return;
    const menu = d.querySelector<HTMLElement>(".ab-menu");
    const key = d.closest<HTMLElement>("[data-verse]")?.dataset.verse ?? "";
    if (!menu || !/^\d+:\d+$/.test(key) || menu.querySelector("[data-ayah-notes]")) return;
    const b = el("button", "", tr("ملاحظاتي", "My notes"));
    b.type = "button";
    b.dataset.ayahNotes = key;
    menu.prepend(b);
  },
  true,
);

document.addEventListener("astro:page-load", () => {
  who = null;
  void counts();
});
window.addEventListener("kunuz:qid", () => {
  who = null;
});
