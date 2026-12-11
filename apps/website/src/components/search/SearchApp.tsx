import type { Locale } from "@mihrab/i18n";
import { SearchResponse, SuggestResponse } from "@mihrab/contracts";
import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { LOCALE_TRANSLATION } from "../../lib/qf-translations";
import { KEYS, pushCapped, read } from "../../lib/storage";

interface Props {
  locale: Locale;
  apiUrl: string;
  labels: Record<string, string>;
  surahNames: string[];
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
const QF_EMPTY: QfState = { state: "idle", verses: [], nav: [], total: 0, next: null };

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };
const plain = (html: string) =>
  html
    .replace(/<sup[^>]*>[\s\S]*?<\/sup>/g, "")
    .replace(/<[^>]*>/g, "")
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e: string) => ENTITIES[e] ?? "");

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

export default function SearchApp({ locale, apiUrl, labels, surahNames }: Props) {
  const L = (k: string) => labels[k] ?? k;
  const [q, setQ] = useState("");
  const [exact, setExact] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [hits, setHits] = useState<Hit[]>([]);
  const [total, setTotal] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const [suggestions, setSuggestions] = useState<ReturnType<typeof SuggestResponse.parse>["data"]>([]);
  const [qf, setQf] = useState<QfState>(QF_EMPTY);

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
  const suggestionHref = (entityId: string) => {
    const [kind, key = ""] = entityId.split(":");
    return kind === "surah"
      ? `/${locale}/quran/${key}`
      : `/${locale}/reciters/${key.replace(/^mp3quran-/, "")}`;
  };
  const abort = useRef<AbortController | null>(null);
  const fmt = new Intl.NumberFormat(locale === "ar" ? "ar-EG-u-nu-arab" : "en", { useGrouping: false });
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
              href: `/${locale}/quran/hizb/${n}`,
              label: ar ? `الحزب ${fmt.format(n)}` : plain(it.name),
              id: `hizb:${n}`,
            }
          : null;
      case "page":
        return n <= 604
          ? {
              href: `/${locale}/quran/page/${n}`,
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

  async function run(query: string, phrase: boolean) {
    const term = query.trim();
    if (!term) return;
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setStatus("loading");
    setQf({ ...QF_EMPTY, state: "loading" });
    void loadQf(term, 1, ctrl.signal);
    const params = new URLSearchParams({ q: term, mode: phrase ? "phrase" : "prefix", limit: "50" });
    history.replaceState(null, "", `?${new URLSearchParams({ q: term, ...(phrase ? { exact: "1" } : {}) })}`);
    try {
      const res = await fetch(`${apiUrl}/v1/search?${params}`, {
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
    if (s < 1 || s > 114 || a < 1) return null;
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
            {locale === "ar" ? "اذهب إلى الآية" : "Go to ayah"} {ref.label}
          </a>
        </p>
      )}
      {suggestions.length > 0 && (
        <ul className="suggestions" aria-label={L("search.suggestions")}>
          {suggestions.map((x) => (
            <li key={x.entityId}>
              <a className="btn" href={suggestionHref(x.entityId)} data-kind={x.kind}>
                {localName(x.name)}
              </a>
            </li>
          ))}
        </ul>
      )}
      {qfNav.length > 0 && (
        <ul className="suggestions" aria-label={locale === "ar" ? "انتقل إلى" : "Go to"}>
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
        {status === "loading" && <p className="muted">…</p>}
        {status === "error" && <p className="notice">{L("search.error")}</p>}
        {status === "done" && (hits.length > 0 || extra.length === 0) && (
          <p className="muted" data-testid="result-count">
            {fmt.format(total)} {L("search.results")}
          </p>
        )}
        {status === "done" && hits.length === 0 && qf.state !== "loading" && extra.length === 0 && (
          <p>{L("search.none")}</p>
        )}
      </div>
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
            {locale === "ar"
              ? hits.length
                ? "نتائج أخرى من محرك بحث Quran Foundation"
                : "نتائج من محرك بحث Quran Foundation"
              : hits.length
                ? "More results from Quran Foundation search"
                : "Results from Quran Foundation search"}{" "}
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
                if (ctrl && qf.next) void loadQf(q.trim(), qf.next, ctrl.signal);
              }}
            >
              {locale === "ar" ? "المزيد من النتائج" : "More results"}
            </button>
          )}
        </section>
      )}
    </div>
  );
}
