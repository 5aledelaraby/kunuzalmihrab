import type { Locale } from "@mihrab/i18n";
import { SearchResponse, SuggestResponse } from "@mihrab/contracts";
import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { fullLocale } from "../../lib/ayah-link";
import { LOCALE_TRANSLATION } from "../../lib/qf-translations";
import { KEYS, pushCapped, read } from "../../lib/storage";
import { textOfHtml, withoutElements } from "../../lib/html-text";

interface Props {
  locale: Locale;
  apiUrl: string;
  labels: Record<string, string>;
  surahNames: string[];
  /** Ayahs in each surah, so that a reference such as 2:999 is not offered as a link. */
  ayahCounts: number[];
}

type Hit = ReturnType<typeof SearchResponse.parse>["data"]["hits"][number];
type Status = "idle" | "loading" | "done" | "error";

/* Quran Foundation's search (GET /qf/search): it also finds words in the translations of the
   meanings (the page language's and English), so readers can search in their own language. */
interface QfItem {
  result_type: string;
  key: string | number;
  name: string;
  arabic?: string;
  isArabic?: boolean;
}
interface QfBody {
  result?: { navigation?: QfItem[]; verses?: QfItem[] };
  pagination?: { total_records?: number; next_page?: number | null };
}
type Piece = { t: string; hl: boolean };
interface QfVerse {
  id: string;
  arabic: Piece[];
  translation: Piece[] | null;
}
interface QfState {
  state: "idle" | "loading" | "done" | "error";
  verses: QfVerse[];
  nav: { href: string; label: string; id: string }[];
  total: number;
  next: number | null;
}
/* Search by root: the index (public/data/roots.json, built by scripts/roots/build_roots.py from the
   Quranic Arabic Corpus, GNU GPL, corpus.quran.com) is loaded only when the reader asks for it. */
interface RootIndex {
  ayahs: string[];
  r: Record<string, number[]>;
  f: Record<string, string>;
}
let rootIndex: Promise<RootIndex> | null = null;
const loadRoots = () =>
  (rootIndex ??= fetch("/data/roots.json")
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<RootIndex>;
    })
    .catch((e) => {
      rootIndex = null;
      throw e;
    }));
const arNorm = (w: string) =>
  w
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه");
/** The root of a word: the word itself when it is a root, else its form, with و/ف, ب/ل/ك and ال taken off. */
function rootOf(idx: RootIndex, word: string): string | null {
  const w = arNorm(word);
  const roots = new Map(Object.keys(idx.r).map((r) => [arNorm(r), r]));
  if (roots.has(w)) return roots.get(w)!;
  const tries = [w];
  for (const re of [/^[وف]/, /^لل/, /^[بلك]/, /^ال/]) {
    const last = tries[tries.length - 1]!;
    if (re.test(last) && last.length > 3) tries.push(last.replace(re, re.source === "^لل" ? "ال" : ""));
  }
  for (const t of tries) if (idx.f[t]) return idx.f[t]!;
  return null;
}
const surahText = new Map<number, Promise<{ a: number; t: string }[]>>();
const textOf = (s: number) => {
  if (!surahText.has(s))
    surahText.set(
      s,
      fetch(`/data/surah/${s}.json`)
        .then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.json() as Promise<{ a: number; t: string }[]>;
        })
        .catch((e) => {
          surahText.delete(s); // try again next time
          throw e;
        }),
    );
  return surahText.get(s)!;
};
interface RootState {
  state: "idle" | "loading" | "done" | "none" | "error";
  root: string;
  keys: string[];
  shown: { id: string; text: string }[];
}
const ROOT_EMPTY: RootState = { state: "idle", root: "", keys: [], shown: [] };
const ROOT_PAGE = 20;

const AR_PLURAL = new Intl.PluralRules("ar");
const ayahCountAr = (n: number, fmt: Intl.NumberFormat) => {
  const f = AR_PLURAL.select(n);
  return `${fmt.format(n)} ${f === "two" ? "آيتان" : f === "few" ? "آيات" : "آية"}`;
};

const QF_EMPTY: QfState = { state: "idle", verses: [], nav: [], total: 0, next: null };

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };
const plain = (html: string) =>
  textOfHtml(withoutElements(html, "sup")).replace(
    /&(amp|lt|gt|quot|#39|nbsp);/g,
    (_, e: string) => ENTITIES[e] ?? "",
  );

/** The text of a result with the matched words marked (<em> in the answer); no HTML is inserted. */
function pieces(html: string): Piece[] {
  const out: Piece[] = [];
  const re = /<em>([\s\S]*?)<\/em>/g;
  let last = 0;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    if (m.index > last) out.push({ t: plain(html.slice(last, m.index)), hl: false });
    out.push({ t: plain(m[1] ?? ""), hl: true });
    last = re.lastIndex;
  }
  if (last < html.length) out.push({ t: plain(html.slice(last)), hl: false });
  return out.filter((p) => p.t);
}
const Marked = ({ parts }: { parts: Piece[] }) => (
  <>{parts.map((p, i) => (p.hl ? <mark key={i}>{p.t}</mark> : <span key={i}>{p.t}</span>))}</>
);

export default function SearchApp({ locale, apiUrl, labels, surahNames, ayahCounts }: Props) {
  const L = (k: string) => labels[k] ?? k;
  const [q, setQ] = useState("");
  const [exact, setExact] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [hits, setHits] = useState<Hit[]>([]);
  const [total, setTotal] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const [suggestions, setSuggestions] = useState<ReturnType<typeof SuggestResponse.parse>["data"]>([]);
  const [qf, setQf] = useState<QfState>(QF_EMPTY);
  const [searched, setSearched] = useState("");
  const [rt, setRt] = useState<RootState>(ROOT_EMPTY);

  // Typo-tolerant suggestions for surah and reciter names (debounced).
  useEffect(() => {
    const term = q.trim();
    if (term.length < 3) {
      setSuggestions([]);
      return;
    }
    const ctrl = new AbortController();
    const id = window.setTimeout(() => {
      fetch(`${apiUrl}/v1/search/suggest?${new URLSearchParams({ q: term, limit: "6" })}`, {
        signal: ctrl.signal,
      })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
        .then((body) => setSuggestions(SuggestResponse.parse(body).data))
        .catch((err: unknown) => {
          if (!(err instanceof DOMException && err.name === "AbortError"))
            console.warn("[kunuz-al-mihrab] suggestions unavailable", err);
        });
    }, 250);
    return () => {
      window.clearTimeout(id);
      ctrl.abort();
    };
  }, [q, apiUrl]);

  // Names come as "Arabic — English"; show only the page's language.
  const localName = (name: string) => {
    const [ar, en] = name.split(" — ");
    return (locale === "ar" ? ar : en || ar)?.trim() || name;
  };
  const suggestionName = (entityId: string, name: string) => {
    const surah = /^surah:(\d{1,3})$/.exec(entityId);
    return (surah && surahNames[Number(surah[1]) - 1]) || localName(name);
  };
  const suggestionHref = (entityId: string) => {
    const [kind, key = ""] = entityId.split(":");
    return kind === "surah"
      ? `/${locale}/quran/${key}`
      : `/${fullLocale(locale)}/reciters/${key.replace(/^mp3quran-/, "")}`;
  };
  const abort = useRef<AbortController | null>(null);
  const fmt = new Intl.NumberFormat(locale === "ar" ? "ar-EG-u-nu-arab" : locale, { useGrouping: false });
  const ayahHref = (s: number, a: number) =>
    locale === "ar" ? `/ar/quran/${s}/${a}` : `/${locale}/quran/${s}#v${s}-${a}`;

  /** Links for the places Quran Foundation's search recognised (a juz, hizb or page; surah names
      come from the site's own typo-tolerant suggestions). */
  const navOf = (it: QfItem): { href: string; label: string; id: string } | null => {
    const k = String(it.key);
    const n = Number(k);
    if (!/^\d{1,3}$/.test(k) || n < 1) return null;
    const ar = locale === "ar";
    switch (it.result_type) {
      case "juz":
        return n <= 30
          ? {
              href: `/${locale}/quran/juz/${n}`,
              label: ar ? `الجزء ${fmt.format(n)}` : plain(it.name),
              id: `juz:${n}`,
            }
          : null;
      case "hizb":
        return n <= 60
          ? {
              href: `/${fullLocale(locale)}/quran/hizb/${n}`,
              label: ar ? `الحزب ${fmt.format(n)}` : plain(it.name),
              id: `hizb:${n}`,
            }
          : null;
      case "page":
        return n <= 604
          ? {
              href: `/${fullLocale(locale)}/quran/page/${n}`,
              label: ar ? `الصفحة ${fmt.format(n)}` : plain(it.name),
              id: `page:${n}`,
            }
          : null;
      default:
        return null;
    }
  };

  async function loadQf(term: string, page: number, signal: AbortSignal) {
    const own = LOCALE_TRANSLATION[locale];
    const params = new URLSearchParams({
      mode: "advanced",
      query: term,
      get_text: "1",
      highlight: "1",
      translation_ids: [...new Set([own, 20].filter(Boolean))].join(","),
      ...(page > 1 ? { page: String(page) } : {}),
    });
    try {
      const res = await fetch(`${apiUrl}/qf/search?${params}`, { signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = (await res.json()) as QfBody;
      const verses: QfVerse[] = [];
      for (const it of body.result?.verses ?? []) {
        const id = String(it.key);
        if (it.result_type !== "ayah" || !/^\d{1,3}:\d{1,3}$/.test(id)) continue;
        const arabicMatch = it.isArabic !== false || !it.arabic;
        verses.push({
          id,
          arabic: arabicMatch ? pieces(it.name) : [{ t: plain(it.arabic ?? ""), hl: false }],
          translation: arabicMatch ? null : pieces(it.name),
        });
      }
      const nav = (body.result?.navigation ?? []).map(navOf).filter((x) => x !== null);
      setQf((old) => ({
        state: "done",
        verses:
          page > 1
            ? [...old.verses, ...verses.filter((v) => !old.verses.some((o) => o.id === v.id))]
            : verses,
        nav: page > 1 ? old.nav : nav,
        total: body.pagination?.total_records ?? verses.length,
        next: body.pagination?.next_page ?? null,
      }));
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      console.warn("[kunuz-al-mihrab] Quran Foundation search unavailable", err);
      setQf((old) => (page > 1 ? { ...old, next: null } : { ...QF_EMPTY, state: "error" }));
    }
  }

  /** The next ayahs of the root; `search` is the search they belong to, dropped when a new one started. */
  async function showMore(keys: string[], from: number, search = abort.current) {
    setRt((o) => ({ ...o, state: "loading" }));
    const page = keys.slice(from, from + ROOT_PAGE);
    const rows = await Promise.all(
      page.map(async (id) => {
        const [s, a] = id.split(":").map(Number) as [number, number];
        const t = (await textOf(s)).find((x) => x.a === a)?.t ?? "";
        return { id, text: t.trim() };
      }),
    );
    if (search === abort.current) setRt((o) => ({ ...o, state: "done", shown: [...o.shown, ...rows] }));
  }

  async function searchRoot(word: string) {
    const search = abort.current;
    setRt({ ...ROOT_EMPTY, state: "loading" });
    try {
      const idx = await loadRoots();
      if (search !== abort.current) return;
      const root = rootOf(idx, word);
      if (!root) return setRt({ ...ROOT_EMPTY, state: "none" });
      const keys = (idx.r[root] ?? []).map((n) => idx.ayahs[n]!).filter(Boolean);
      setRt({ state: "loading", root, keys, shown: [] });
      await showMore(keys, 0, search);
    } catch (err) {
      if (search !== abort.current) return;
      console.warn("[kunuz-al-mihrab] root search unavailable", err);
      setRt({ ...ROOT_EMPTY, state: "error" });
    }
  }

  // The API answers 5xx for a moment now and then (a Worker isolate restarting, a cold D1). One retry turns that
  // blip into a normal search instead of the "search is unavailable" notice.
  async function searchOnce(url: string, init: RequestInit): Promise<Response> {
    const first = await fetch(url, init);
    if (first.status < 500) return first;
    await new Promise((r) => setTimeout(r, 400));
    return fetch(url, init);
  }

  async function run(query: string, phrase: boolean) {
    const term = query.trim();
    if (!term) return;
    setSearched(term);
    setRt(ROOT_EMPTY);
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setStatus("loading");
    setQf({ ...QF_EMPTY, state: "loading" });
    void loadQf(term, 1, ctrl.signal);
    const params = new URLSearchParams({ q: term, mode: phrase ? "phrase" : "prefix", limit: "50" });
    // The page switcher keeps its place in the state: without it, «back» from a result shows nothing.
    history.replaceState(
      history.state,
      "",
      `?${new URLSearchParams({ q: term, ...(phrase ? { exact: "1" } : {}) })}`,
    );
    try {
      const res = await searchOnce(`${apiUrl}/v1/search?${params}`, {
        signal: ctrl.signal,
        headers: { accept: "application/json" },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const parsed = SearchResponse.parse(await res.json());
      setHits(parsed.data.hits);
      setTotal(parsed.data.total);
      setStatus("done");
      setRecent(pushCapped<string>(KEYS.searches, term, (a, b) => a === b, 8));
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      console.error("[kunuz-al-mihrab] search failed", err);
      setStatus("error");
    }
  }

  useEffect(() => {
    setRecent(read<string[]>(KEYS.searches, []));
    const p = new URLSearchParams(location.search);
    const initial = p.get("q");
    if (initial) {
      setQ(initial);
      setExact(p.get("exact") === "1");
      void run(initial, p.get("exact") === "1");
    }
  }, []);

  // An ayah reference such as "2:255" or "٢:٢٥٥" goes straight to the ayah.
  const ref = (() => {
    const m = /^\s*(\d{1,3})\s*[:：/.-]\s*(\d{1,3})\s*$/.exec(
      q
        .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
        .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0)),
    );
    const s = m ? Number(m[1]) : 0;
    const a = m ? Number(m[2]) : 0;
    if (a < 1 || a > (ayahCounts[s - 1] ?? 0)) return null;
    return {
      label: `${surahNames[s - 1] ?? s} ${fmt.format(s)}:${fmt.format(a)}`,
      href: locale === "ar" ? `/ar/quran/${s}/${a}` : `/${locale}/quran/${s}#v${s}-${a}`,
    };
  })();

  // Quran Foundation results that the site's own search did not already list.
  const seen = new Set(hits.map((h) => h.id));
  const extra = qf.verses.filter((v) => !seen.has(v.id));
  const qfNav = qf.nav.filter((x) => !suggestions.some((sg) => sg.entityId === x.id));

  const submit = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (ref) {
      location.href = ref.href;
      return;
    }
    void run(q, exact);
  };

  return (
    <div className="search-app">
      <form className="search-form" role="search" onSubmit={submit}>
        <label className="visually-hidden" htmlFor="sq">
          {L("search.title")}
        </label>
        <input
          id="sq"
          className="input"
          type="search"
          value={q}
          onChange={(e) => setQ(e.currentTarget.value)}
          placeholder={L("search.placeholder")}
          autoComplete="off"
          enterKeyHint="search"
        />
        <button className="btn btn-primary" type="submit">
          {L("search.submit")}
        </button>
        <label className="exact">
          <input type="checkbox" checked={exact} onChange={(e) => setExact(e.currentTarget.checked)} />{" "}
          {L("search.exact")}
        </label>
      </form>
      {ref && (
        <p className="search-ref">
          <a className="btn btn-primary" href={ref.href}>
            {L("search.goToAyah")} {ref.label}
          </a>
        </p>
      )}
      {suggestions.length > 0 && (
        <ul className="suggestions" aria-label={L("search.suggestions")}>
          {suggestions.map((x) => (
            <li key={x.entityId}>
              <a className="btn" href={suggestionHref(x.entityId)} data-kind={x.kind}>
                {suggestionName(x.entityId, x.name)}
              </a>
            </li>
          ))}
        </ul>
      )}
      {qfNav.length > 0 && (
        <ul className="suggestions" aria-label={L("search.goTo")}>
          {qfNav.map((x) => (
            <li key={x.id}>
              <a className="btn" href={x.href}>
                {x.label}
              </a>
            </li>
          ))}
        </ul>
      )}
      <p className="muted small">{L("search.scopeNote")}</p>
      {recent.length > 0 && status === "idle" && (
        <div className="recent">
          <span className="muted">{L("search.recent")}:</span>
          {recent.map((r) => (
            <button
              key={r}
              type="button"
              className="btn"
              onClick={() => {
                setQ(r);
                void run(r, exact);
              }}
            >
              {r}
            </button>
          ))}
        </div>
      )}
      <div aria-live="polite" className="status">
        {status === "loading" && <p className="muted">{L("player.loading")}</p>}
        {status === "error" && qf.state !== "loading" && qf.verses.length === 0 && (
          <p className="notice">{L("search.error")}</p>
        )}
        {status === "done" && (hits.length > 0 || extra.length === 0) && (
          <p className="muted" data-testid="result-count">
            {fmt.format(total)} {L("search.results")}
          </p>
        )}
        {status === "done" && hits.length === 0 && qf.state !== "loading" && extra.length === 0 && (
          <p>{L("search.none")}</p>
        )}
      </div>
      {/^[\u0621-\u0652\u0671]{2,15}$/u.test(searched) && (
        <section className="root-results" aria-labelledby={rt.root ? "root-h" : undefined}>
          {rt.state === "idle" && (
            <button type="button" className="btn" onClick={() => void searchRoot(searched)}>
              {L("search.allOfRoot").replace("{w}", searched)}
            </button>
          )}
          {rt.state === "loading" && !rt.root && (
            <p className="muted" role="status">
              {L("player.loading")}
            </p>
          )}
          {rt.state === "none" && <p className="muted">{L("search.noRoot")}</p>}
          {rt.state === "error" && <p className="notice">{L("search.rootUnavailable")}</p>}
          {rt.root && (
            <>
              <h2 id="root-h">
                {L("search.root")} «{[...rt.root].join(" ")}» —{" "}
                {locale === "ar"
                  ? ayahCountAr(rt.keys.length, fmt)
                  : L("search.ayahs").replace("{n}", fmt.format(rt.keys.length))}
              </h2>
              <ol className="results">
                {rt.shown.map((v) => {
                  const [s, a] = v.id.split(":").map(Number) as [number, number];
                  return (
                    <li key={v.id} className="card">
                      <a href={ayahHref(s, a)} className="ref">
                        {surahNames[s - 1]} · {fmt.format(s)}:{fmt.format(a)}
                      </a>
                      <p className="ayah-text" lang="ar" dir="rtl">
                        {v.text}
                      </p>
                    </li>
                  );
                })}
              </ol>
              {rt.shown.length < rt.keys.length && rt.state === "done" && (
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    void showMore(rt.keys, rt.shown.length).catch((err: unknown) => {
                      console.warn("[kunuz-al-mihrab] more ayahs of the root unavailable", err);
                      setRt((o) => ({ ...o, state: "done" }));
                    })
                  }
                >
                  {L("search.more")}
                </button>
              )}
              <p className="muted small">
                {L("search.rootsFrom")}{" "}
                <a href="https://corpus.quran.com" rel="noopener">
                  Quranic Arabic Corpus
                </a>{" "}
                (GNU GPL)
              </p>
            </>
          )}
        </section>
      )}
      <ol className="results">
        {hits.map((h) => {
          const [s, a] = h.id.split(":").map(Number) as [number, number];
          return (
            <li key={`${h.id}-${h.matched}`} className="card">
              <a href={ayahHref(s, a)} className="ref">
                {surahNames[s - 1]} · {fmt.format(s)}:{fmt.format(a)}
              </a>
              <p className="ayah-text" lang="ar" dir="rtl">
                {h.text}
              </p>
              {h.secondary && (
                <p className="ayah-translation" lang="en" dir="ltr">
                  {h.secondary}
                </p>
              )}
            </li>
          );
        })}
      </ol>
      {extra.length > 0 && (
        <section className="qf-results" aria-labelledby="qf-h">
          <h2 id="qf-h">
            {L(hits.length ? "search.qfMore" : "search.qfResults")}{" "}
            <span className="muted small">({fmt.format(Math.max(qf.total, extra.length))})</span>
          </h2>
          <ol className="results">
            {extra.map((v) => {
              const [s, a] = v.id.split(":").map(Number) as [number, number];
              return (
                <li key={v.id} className="card">
                  <a href={ayahHref(s, a)} className="ref">
                    {surahNames[s - 1]} · {fmt.format(s)}:{fmt.format(a)}
                  </a>
                  <p className="ayah-text" lang="ar" dir="rtl">
                    <Marked parts={v.arabic} />
                  </p>
                  {v.translation && (
                    <p className="ayah-translation" dir="auto">
                      <Marked parts={v.translation} />
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
          {qf.next && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                const ctrl = abort.current;
                if (ctrl && qf.next) void loadQf(searched, qf.next, ctrl.signal);
              }}
            >
              {L("search.moreResults")}
            </button>
          )}
        </section>
      )}
    </div>
  );
}
