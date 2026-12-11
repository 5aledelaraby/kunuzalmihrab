import type { Locale } from "@mihrab/i18n";
import { SearchResponse, SuggestResponse } from "@mihrab/contracts";
import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { KEYS, pushCapped, read } from "../../lib/storage";

interface Props {
  locale: Locale;
  apiUrl: string;
  labels: Record<string, string>;
  surahNames: string[];
}

type Hit = ReturnType<typeof SearchResponse.parse>["data"]["hits"][number];
type Status = "idle" | "loading" | "done" | "error";

export default function SearchApp({ locale, apiUrl, labels, surahNames }: Props) {
  const L = (k: string) => labels[k] ?? k;
  const [q, setQ] = useState("");
  const [exact, setExact] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [hits, setHits] = useState<Hit[]>([]);
  const [total, setTotal] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const [suggestions, setSuggestions] = useState<ReturnType<typeof SuggestResponse.parse>["data"]>([]);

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

  async function run(query: string, phrase: boolean) {
    const term = query.trim();
    if (!term) return;
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setStatus("loading");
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
        {status === "done" && (
          <p className="muted" data-testid="result-count">
            {fmt.format(total)} {L("search.results")}
          </p>
        )}
        {status === "done" && hits.length === 0 && <p>{L("search.none")}</p>}
      </div>
      <ol className="results">
        {hits.map((h) => {
          const [s, a] = h.id.split(":").map(Number) as [number, number];
          return (
            <li key={`${h.id}-${h.matched}`} className="card">
              <a
                href={locale === "ar" ? `/ar/quran/${s}/${a}` : `/${locale}/quran/${s}#v${s}-${a}`}
                className="ref"
              >
                {surahNames[s - 1]} · {h.id}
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
    </div>
  );
}
