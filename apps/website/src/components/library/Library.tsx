import type { Locale } from "@mihrab/i18n";
import { useEffect, useState } from "react";
import { fullLocale } from "../../lib/ayah-link";
import { loadCatalog, type Catalog } from "../../lib/catalog";
import { KEYS, read, write, type Bookmark, type HistoryEntry, type RecentAudio } from "../../lib/storage";

interface Props {
  locale: Locale;
  labels: Record<string, string>;
  surahNames: string[];
}

export default function Library({ locale, labels, surahNames }: Props) {
  const L = (k: string) => labels[k] ?? k;
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [favs, setFavs] = useState<number[]>([]);
  const [recent, setRecent] = useState<RecentAudio[]>([]);
  const [catalog, setCatalog] = useState<Catalog | null>(null);

  const refresh = () => {
    setBookmarks(read<Bookmark[]>(KEYS.bookmarks, []));
    setHistory(read<HistoryEntry[]>(KEYS.history, []));
    setFavs(read<number[]>(KEYS.favReciters, []));
    setRecent(read<RecentAudio[]>(KEYS.recent, []));
  };

  useEffect(() => {
    refresh();
    loadCatalog()
      .then(setCatalog)
      .catch((err: unknown) => console.warn("[kunuz-al-mihrab] catalogue unavailable for library", err));
    window.addEventListener("kunuz:storage", refresh);
    return () => window.removeEventListener("kunuz:storage", refresh);
  }, []);

  const num = new Intl.NumberFormat(locale === "ar" ? "ar-EG-u-nu-arab" : locale, { useGrouping: false });
  const reciterName = (id: number) => {
    const r = catalog?.recitations.find((x) => x.reciterId === id);
    return r ? (locale === "ar" ? r.reciterAr : (r.reciterEn ?? r.reciterAr)) : `#${id}`;
  };
  const verseLink = (key: string) => {
    const [s, a] = key.split(":").map(Number) as [number, number];
    return {
      href: `/${locale}/quran/${s}#v${s}-${a}`,
      // In Arabic the surah's number comes first from the right, as under the ayahs themselves.
      label: `${surahNames[s - 1] ?? s} · ${num.format(s)}${locale === "ar" ? "\u200F:\u200F" : ":"}${num.format(a)}`,
    };
  };
  const empty = <p className="muted">{L("library.empty")}</p>;

  return (
    <div className="library">
      <section>
        <h2>{L("library.bookmarks")}</h2>
        {bookmarks.length === 0 ? (
          empty
        ) : (
          <ul className="items">
            {bookmarks.map((b) => {
              const v = verseLink(b.key);
              return (
                <li key={b.key}>
                  <a href={v.href}>{v.label}</a>
                  <button
                    type="button"
                    className="btn"
                    onClick={() =>
                      write(
                        KEYS.bookmarks,
                        bookmarks.filter((x) => x.key !== b.key),
                      )
                    }
                  >
                    {L("library.remove")}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <section>
        <h2>{L("library.history")}</h2>
        {history.length === 0 ? (
          empty
        ) : (
          <ul className="items">
            {history.map((h) => (
              <li key={h.surah}>
                <a href={h.url.replace(/^\/[a-z]{2}\//, `/${locale}/`)}>{verseLink(h.key).label}</a>
                <span className="muted">
                  {new Date(h.at).toLocaleDateString(locale === "ar" ? "ar-EG" : locale)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h2>{L("library.favoriteReciters")}</h2>
        {favs.length === 0 ? (
          empty
        ) : (
          <ul className="items">
            {favs.map((id) => (
              <li key={id}>
                <a href={`/${fullLocale(locale)}/reciters/${id}`}>{reciterName(id)}</a>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    write(
                      KEYS.favReciters,
                      favs.filter((x) => x !== id),
                    )
                  }
                >
                  {L("library.remove")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h2>{L("library.recent")}</h2>
        {recent.length === 0 ? (
          empty
        ) : (
          <ul className="items">
            {recent.map((r) => (
              <li key={`${r.recitationId}-${r.surah}`}>
                <button
                  type="button"
                  className="btn"
                  data-play-recitation={r.recitationId}
                  data-play-surah={r.surah}
                >
                  ▶ {surahNames[r.surah - 1]} — {reciterName(r.reciterId)}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
