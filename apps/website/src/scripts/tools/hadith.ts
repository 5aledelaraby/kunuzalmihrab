/**
 * Hadith page: topics, hadith titles and full hadith with grade, sources and explanation, from the
 * HadeethEnc.com API. Text is inserted with textContent only (never as HTML).
 */
const API = "https://hadeethenc.com/api/v1";
interface Category {
  id: string;
  title: string;
  hadeeths_count: string;
}
interface Item {
  id: string;
  title: string;
}
interface Hadith {
  title: string;
  hadeeth: string;
  attribution: string;
  grade: string;
  explanation: string;
  hints: string[];
  reference?: string;
}

const get = async <T>(path: string): Promise<T> => {
  const res = await fetch(`${API}${path}`);
  if (!res.ok) throw new Error(`hadeethenc ${res.status}`);
  return (await res.json()) as T;
};
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, cls?: string) => {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};

function init() {
  const box = document.querySelector<HTMLElement>("[data-hadith]");
  if (!box) return;
  const view = box.querySelector<HTMLElement>("[data-view]")!;
  const status = box.querySelector<HTMLElement>("[data-status]")!;
  // The hadith are published here in Arabic and English: Arabic readers get the first, everyone else the second.
  const lang = box.dataset.lang === "ar" ? "ar" : "en";
  /** Text of the hadith itself, marked with its own language and direction when the page is in another one. */
  const said = <K extends keyof HTMLElementTagNameMap>(tag: K, text: string, cls?: string) => {
    const e = el(tag, text, cls);
    if (box.dataset.lang !== lang) {
      e.lang = lang;
      e.dir = lang === "ar" ? "rtl" : "ltr";
    }
    return e;
  };
  const labelled = (label: string | undefined, text: string, cls: string) => {
    const p = el("p", `${label}: `, cls);
    p.append(said("bdi", text));
    return p;
  };
  const L = JSON.parse(box.dataset.l ?? "{}") as Record<string, string>;
  const busy = (on: boolean) => (status.textContent = on ? (L.loading ?? "") : "");
  const fail = (err: unknown) => {
    console.warn("[kunuz-al-mihrab] hadith unavailable", err);
    status.textContent = L.failed ?? "";
  };
  const backButton = (onClick: () => void) => {
    const b = el("button", L.back, "btn");
    b.type = "button";
    b.onclick = onClick;
    return b;
  };

  async function categories() {
    busy(true);
    try {
      const cats = await get<Category[]>(`/categories/roots/?language=${lang}`);
      const ul = el("ul", undefined, "cats");
      for (const c of cats) {
        const b = el("button", undefined, "btn");
        b.type = "button";
        const count = Number(c.hadeeths_count);
        const shown = Number.isFinite(count)
          ? count.toLocaleString(lang === "ar" ? "ar-EG" : "en")
          : c.hadeeths_count;
        b.append(said("span", c.title), el("span", shown, "muted small"));
        b.onclick = () => void list(c, 1);
        const li = el("li");
        li.append(b);
        ul.append(li);
      }
      view.replaceChildren(ul);
      busy(false);
    } catch (err) {
      fail(err);
    }
  }

  async function list(cat: Category, page: number, keep?: HTMLElement) {
    busy(true);
    try {
      const r = await get<{ data: Item[]; meta: { last_page: number | string } }>(
        `/hadeeths/list/?language=${lang}&category_id=${encodeURIComponent(cat.id)}&page=${page}&per_page=20`,
      );
      const ul = keep ?? el("ul", undefined, "list");
      for (const h of r.data) {
        const b = said("button", h.title, "btn");
        b.type = "button";
        b.onclick = () => void one(h.id, () => void list(cat, 1));
        const li = el("li");
        li.append(b);
        ul.append(li);
      }
      const nodes: HTMLElement[] = [backButton(() => void categories()), said("h2", cat.title), ul];
      if (page < Number(r.meta.last_page)) {
        const more = el("button", L.more, "btn");
        more.type = "button";
        more.onclick = () => void list(cat, page + 1, ul);
        nodes.push(more);
      }
      view.replaceChildren(...nodes);
      busy(false);
    } catch (err) {
      fail(err);
    }
  }

  async function one(id: string, back: () => void) {
    busy(true);
    try {
      const h = await get<Hadith>(`/hadeeths/one/?language=${lang}&id=${encodeURIComponent(id)}`);
      const article = el("article", undefined, "card");
      article.append(said("h2", h.title), said("p", h.hadeeth, "text"));
      article.append(labelled(L.grade, h.grade, "meta"), labelled(L.source, h.attribution, "muted"));
      if (h.explanation) article.append(el("h2", L.explanation), said("p", h.explanation));
      if (Array.isArray(h.hints) && h.hints.length) {
        const ul = el("ul");
        h.hints.forEach((x) => ul.append(said("li", x)));
        article.append(el("h2", L.lessons), ul);
      }
      if (h.reference) article.append(el("h2", L.reference), said("p", h.reference, "muted small"));
      view.replaceChildren(backButton(back), article);
      busy(false);
      view.scrollIntoView({ block: "start" });
    } catch (err) {
      fail(err);
    }
  }

  void categories();
}

document.addEventListener("astro:page-load", init);

export {};
