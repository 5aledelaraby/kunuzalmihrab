/**
 * Collections (Quran ID, scope "collection"): the visitor's named groups of saved ayahs on
 * Quran.com, the same ones Quran.com's apps show.
 *  - Under an ayah, «⋯» → «المجموعات»: tick the collections the ayah belongs to, or make a new one.
 *  - On the saved-ayahs page, a «مجموعاتي على Quran.com» section lists each collection's ayahs.
 * Only for visitors signed in here; nobody else makes any request.
 */
import { api, can, hint, me, signIn, SignedOut, type Me } from "../lib/qid";

const ar = () => document.documentElement.lang === "ar";
const tr = (a: string, e: string) => (ar() ? a : e);
const num = (x: number) => x.toLocaleString(ar() ? "ar-EG" : "en");
const MUSHAF = 1;

interface Collection {
  id: string;
  name: string;
  count?: number;
  bookmarksCount?: number;
  isDefault?: boolean;
}
interface QBookmark {
  id: string;
  key: number;
  type: string;
  verseNumber?: number;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) {
  const x = document.createElement(tag);
  if (cls) x.className = cls;
  if (text !== undefined) x.textContent = text;
  return x;
}
/** Quran Foundation answers either {data: …} or the value itself. */
const unwrap = <T>(x: unknown): T =>
  (x && typeof x === "object" && "data" in (x as object) ? (x as { data: T }).data : x) as T;

let who: Promise<Me> | null = null;
const signedIn = () => (hint() ? (who ??= me()) : Promise.resolve<Me>({ enabled: false, signedIn: false }));

async function listCollections(): Promise<Collection[]> {
  const r = await api<unknown>("GET", "/v1/collections?limit=50&sortBy=alphabetical");
  const d = unwrap<Collection[] | { collections?: Collection[] }>(r.data);
  return Array.isArray(d) ? d : (d?.collections ?? []);
}

function relogin(box: HTMLElement) {
  box.replaceChildren(
    el(
      "p",
      "qa-by",
      tr(
        "لتفعيل المجموعات، سجّل الدخول بحساب Quran ID مرة أخرى.",
        "To use collections, sign in with Quran ID again.",
      ),
    ),
  );
  const b = el("button", "btn", tr("الدخول بحساب Quran ID", "Sign in with Quran ID"));
  b.type = "button";
  b.addEventListener("click", signIn);
  box.append(b);
}

/** The box under an ayah: its collections as checkboxes, and a new-collection field. */
async function openForAyah(key: string) {
  const [s, a] = key.split(":").map(Number) as [number, number];
  const ayah = document.getElementById(`v${s}-${a}`);
  if (!ayah) return;
  const shown = ayah.querySelector(`.extra-box[data-kind="collections"]`);
  if (shown) return void shown.remove();
  const box = el("div", "extra-box tafsir", "…");
  box.dataset.kind = "collections";
  ayah.append(box);
  const m = await signedIn();
  if (!m.signedIn) return void box.remove();
  if (!can(m, "collection")) return relogin(box);

  const ref = { key: s, type: "ayah", verseNumber: a, mushaf: MUSHAF };
  let all: Collection[] = [];
  let mine = new Set<string>();
  try {
    const [list, member] = await Promise.all([
      listCollections(),
      api<unknown>("GET", `/v1/bookmarks/collections?mushafId=${MUSHAF}&key=${s}&type=ayah&verseNumber=${a}`),
    ]);
    all = list;
    const ids = unwrap<string[] | { collectionIds?: string[] }>(member.data);
    mine = new Set(Array.isArray(ids) ? ids : (ids?.collectionIds ?? []));
  } catch (e) {
    if (e instanceof SignedOut) return void box.remove();
  }

  const title = el(
    "p",
    "qa-by",
    tr("احفظ الآية في مجموعة على حسابك:", "Save this ayah to a collection in your account:"),
  );
  const list = el("div", "note-actions coll-list");
  const msg = el("p", "qa-by");
  msg.setAttribute("role", "status");

  const addRow = (c: Collection) => {
    const label = el("label", "note-share");
    const box_ = el("input");
    box_.type = "checkbox";
    box_.checked = mine.has(c.id);
    box_.addEventListener("change", async () => {
      box_.disabled = true;
      try {
        const id = encodeURIComponent(c.id);
        const r = box_.checked
          ? await api("POST", `/v1/collections/${id}/bookmarks`, { collectionId: c.id, ...ref })
          : await api("DELETE", `/v1/collections/${id}/bookmarks`, { collectionId: c.id, ...ref });
        if (r.status >= 300) box_.checked = !box_.checked;
        msg.textContent =
          r.status < 300 ? tr("تم.", "Done.") : tr("تعذّر الحفظ الآن.", "Could not be saved now.");
      } catch {
        box_.checked = !box_.checked;
      } finally {
        box_.disabled = false;
      }
    });
    label.append(box_, ` ${c.name}`);
    list.append(label);
  };
  all.forEach(addRow);

  const form = el("form", "note-actions");
  const name = el("input");
  name.type = "text";
  name.maxLength = 100;
  name.placeholder = tr("مجموعة جديدة…", "New collection…");
  name.setAttribute("aria-label", tr("اسم المجموعة الجديدة", "New collection name"));
  name.className = "coll-name";
  const make = el("button", "btn", tr("إنشاء وحفظ الآية فيها", "Create and add"));
  make.type = "submit";
  form.append(name, make);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const n = name.value.trim();
    if (!n) return;
    make.disabled = true;
    try {
      const r = await api<unknown>("POST", "/v1/collections", { name: n });
      const c = unwrap<Collection>(r.data);
      if (r.status < 300 && c?.id) {
        await api("POST", `/v1/collections/${encodeURIComponent(c.id)}/bookmarks`, {
          collectionId: c.id,
          ...ref,
        });
        mine.add(c.id);
        addRow({ ...c, name: c.name || n });
        name.value = "";
        msg.textContent = tr("أُنشئت المجموعة وحُفظت الآية فيها.", "Collection created and the ayah added.");
      } else msg.textContent = tr("تعذّر الإنشاء الآن.", "Could not be created now.");
    } catch {
      msg.textContent = tr("تعذّر الإنشاء الآن.", "Could not be created now.");
    } finally {
      make.disabled = false;
    }
  });
  box.replaceChildren(title, list, form, msg);
}

/** «مجموعاتي على Quran.com» on the saved-ayahs page. */
async function pageSection() {
  const sec = document.querySelector<HTMLElement>("[data-qid-collections]");
  if (!sec) return;
  const m = await signedIn();
  if (!m.signedIn || !can(m, "collection")) return;
  const locale = sec.dataset.locale ?? "ar";
  const names = JSON.parse(sec.dataset.names ?? "[]") as string[];
  let list: Collection[];
  try {
    list = await listCollections();
  } catch {
    return;
  }
  const holder = sec.querySelector<HTMLElement>("[data-coll-list]")!;
  holder.replaceChildren();
  sec.hidden = false;
  if (!list.length) {
    holder.append(
      el(
        "p",
        "muted",
        tr(
          "لا توجد مجموعات بعد. من قائمة ⋯ تحت أي آية اختر «المجموعات».",
          "No collections yet. Open ⋯ under any ayah and choose «Collections».",
        ),
      ),
    );
    return;
  }
  for (const c of list) {
    const d = el("details", "card coll");
    const sum = el("summary");
    const count = c.count ?? c.bookmarksCount;
    sum.textContent = count !== undefined ? `${c.name} (${num(count)})` : c.name;
    d.append(sum);
    const ol = el("ol", "coll-ayahs");
    d.append(ol);
    d.addEventListener("toggle", async () => {
      if (!d.open || ol.childElementCount) return;
      ol.append(el("li", "muted", "…"));
      try {
        const r = await api<unknown>(
          "GET",
          `/v1/collections/${encodeURIComponent(c.id)}?limit=100&sortBy=quranicOrderAsc`,
        );
        const data = unwrap<{ bookmarks?: QBookmark[] }>(r.data);
        const ayahs = (data?.bookmarks ?? []).filter((b) => b.type === "ayah" && b.verseNumber);
        ol.replaceChildren();
        if (!ayahs.length)
          ol.append(el("li", "muted", tr("لا توجد آيات في هذه المجموعة.", "No ayahs in this collection.")));
        for (const b of ayahs) {
          const li = el("li");
          const a = el("a");
          a.href =
            locale === "ar"
              ? `/ar/quran/${b.key}/${b.verseNumber}`
              : `/${locale}/quran/${b.key}#v${b.key}-${b.verseNumber}`;
          a.textContent = ar()
            ? `سورة ${names[b.key - 1] ?? b.key} — الآية ${num(b.verseNumber!)}`
            : `${names[b.key - 1] ?? b.key} ${b.key}:${b.verseNumber}`;
          li.append(a);
          ol.append(li);
        }
      } catch {
        ol.replaceChildren(el("li", "muted", tr("تعذّر التحميل الآن.", "Could not be loaded now.")));
      }
    });
    holder.append(d);
  }
}

document.addEventListener("click", (e) => {
  const b = (e.target as Element | null)?.closest<HTMLElement>("[data-ayah-collections]");
  if (!b) return;
  const key = b.dataset.ayahCollections ?? "";
  b.closest("details")?.removeAttribute("open");
  if (/^\d+:\d+$/.test(key)) void openForAyah(key);
});

/** «المجموعات» in the «⋯» menu, after scripts/ayah-menu.ts has filled it. */
document.addEventListener(
  "toggle",
  (e) => {
    const d = e.target as HTMLElement;
    if (!(d instanceof HTMLDetailsElement) || !d.open || !d.matches("details.ab-more") || !hint()) return;
    const menu = d.querySelector<HTMLElement>(".ab-menu");
    const key = d.closest<HTMLElement>("[data-verse]")?.dataset.verse ?? "";
    if (!menu || !/^\d+:\d+$/.test(key) || menu.querySelector("[data-ayah-collections]")) return;
    const b = el("button", "", tr("المجموعات", "Collections"));
    b.type = "button";
    b.setAttribute("role", "menuitem");
    b.dataset.ayahCollections = key;
    const notes = menu.querySelector("[data-ayah-notes]");
    if (notes) notes.after(b);
    else menu.prepend(b);
  },
  true,
);

document.addEventListener("astro:page-load", () => {
  who = null;
  void pageSection();
});
