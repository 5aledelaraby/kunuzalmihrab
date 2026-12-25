import type { Locale } from "@mihrab/i18n";
import {
  SPEEDS,
  currentTrack,
  currentUrl,
  initialPlayerState,
  playerReducer,
  recitationQueue,
  retryDelayMs,
  type PlayerState,
  type RepeatMode,
  type Track,
} from "@mihrab/audio";
import { formatDuration } from "@mihrab/i18n";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type CSSProperties } from "react";
import { loadCatalog, type Catalog, type CatalogRecitation } from "../../lib/catalog";
import { keepTabInside } from "../../lib/focus";
import { mushafBoxOf, OPEN_MUSHAF } from "../../lib/mushaf-at";
import { notify } from "../../lib/notify";
import { isDownloaded, offlineAudioUrl } from "../../lib/offline-audio";
import { reciterGroups, reciterWords } from "../../lib/reciter-list";
import { KEYS, pushCapped, read, write, type RecentAudio } from "../../lib/storage";
import { SearchList } from "../../scripts/search-list";
import "./player.css";

interface Props {
  locale: Locale;
  labels: Record<string, string>;
  catalogUrl: string;
  defaultRecitationId: number;
}

interface TimedAyah {
  ayah: number;
  start: number;
  end: number;
}

interface SavedPlayer {
  recitationId: number;
  surahs: number[];
  index: number;
  time: number;
  repeat: RepeatMode;
  speed: number;
}

const ICON = {
  pageView: "M6 2h9l5 5v15H6zm8 1.5V8h4.5zM8 11h10v1.6H8zm0 3.2h10v1.6H8zm0 3.2h7v1.6H8z",
  play: "M8 5v14l11-7z",
  pause: "M6 5h4v14H6zM14 5h4v14h-4z",
  prev: "M6 6h2v12H6zM9.5 12l8.5 6V6z",
  next: "M16 6h2v12h-2zM6 18l8.5-6L6 6z",
  repeat: "M7 7h10v3l4-4-4-4v3H5v6h2zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2z",
  shuffle:
    "M10.6 9.2 5.4 4 4 5.4l5.2 5.2zM14.5 4l2 2L4 18.6 5.4 20 18 7.5l2 2V4zm.3 9.4-1.4 1.4 3.1 3.1-2 2H20v-5.5l-2 2z",
  list: "M4 6h16v2H4zm0 5h16v2H4zm0 5h10v2H4z",
  rewind: "M11 18V6l-8.5 6zm.5-6 8.5 6V6z",
  forward: "M4 18l8.5-6L4 6zm9-12v12l8.5-6z",
  volume:
    "M3 9v6h4l5 5V4L7 9zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z",
  muted:
    "M16.5 12A4.5 4.5 0 0 0 14 8v2.2l2.5 2.5zM19 12a7 7 0 0 1-.6 2.8l1.5 1.5A9 9 0 0 0 14 3.2v2.1a7 7 0 0 1 5 6.7zM4.3 3 3 4.3 7.7 9H3v6h4l5 5v-6.7l4.3 4.3a7 7 0 0 1-2.3 1.2v2.1a9 9 0 0 0 3.7-1.8l2 2 1.3-1.3zM12 4 9.9 6.1 12 8.2z",
  more: "M6 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
  down: "M7.4 8.6 12 13.2l4.6-4.6L18 10l-6 6-6-6z",
  book: "M21 5c-1.1-.4-2.3-.5-3.5-.5-1.9 0-4 .4-5.5 1.5C10.5 4.9 8.4 4.5 6.5 4.5S2.5 4.9 1 6v14.6c0 .3.3.5.5.5h.3C3.1 20.4 4.9 20 6.5 20c1.9 0 4 .4 5.5 1.5 1.4-.9 3.8-1.5 5.5-1.5 1.6 0 3.3.3 4.7 1h.3c.3 0 .5-.3.5-.5V6c-.6-.4-1.3-.8-2-1zm0 13.5c-1.1-.3-2.3-.5-3.5-.5-1.7 0-4.1.6-5.5 1.5V8c1.4-.9 3.8-1.5 5.5-1.5 1.2 0 2.4.2 3.5.5z",
  close:
    "M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7 2.9 18.3 9.2 12 2.9 5.7 4.3 4.3l6.3 6.3 6.3-6.3z",
};
/** The <audio> element holds this file (a saved surah's address is relative; `src` never is). */
const holds = (a: HTMLAudioElement, url: string) => a.src === new URL(url, location.href).href;

/** Previous / next ayah arrows point the reading direction (mirrored in Arabic, as on quran.com). */
const Svg = ({ d, flip = false }: { d: string; flip?: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={flip ? "flip-rtl" : undefined}>
    <path d={d} fill="currentColor" />
  </svg>
);

/** The reciters of a surah, with the search box over them (scripts/search-list.ts draws them). */
function ReciterList(props: {
  surah: number;
  chosen: number;
  loading: string;
  onPick: (id: number) => void;
  onError: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const list = useRef<SearchList | null>(null);
  const [ready, setReady] = useState(false);
  const now = useRef(props);
  now.current = props;
  useEffect(() => {
    let gone = false;
    reciterGroups((r) => r.surahs.includes(now.current.surah))
      .then((groups) => {
        const box = host.current;
        const sheet = box?.closest<HTMLElement>(".player-sheet");
        if (gone || !box || !sheet) return;
        box.hidden = false;
        list.current = new SearchList(box, {
          groups,
          value: String(now.current.chosen),
          words: reciterWords(),
          sheet,
          onPick: (value) => now.current.onPick(Number(value)),
        });
        setReady(true);
        list.current.opened();
      })
      .catch(() => now.current.onError());
    return () => {
      gone = true;
      list.current?.destroy();
    };
  }, []);
  useEffect(() => list.current?.show(String(props.chosen)), [props.chosen]);
  return (
    <>
      {!ready && <p className="muted">{props.loading}</p>}
      <div ref={host} className="list-body" hidden={!ready} />
    </>
  );
}

export default function AudioPlayer({ locale, labels, catalogUrl, defaultRecitationId }: Props) {
  const L = (k: string) => labels[k] ?? k;
  const [state, dispatch] = useReducer(playerReducer, initialPlayerState);
  const stateRef = useRef<PlayerState>(state);
  stateRef.current = state;
  const audioRef = useRef<HTMLAudioElement>(null);
  const catalogRef = useRef<Catalog | null>(null);
  const recitationRef = useRef<CatalogRecitation | null>(null);
  /** Where to continue as a share of the file (used when switching to a recitation without ayah timing). */
  const fracRef = useRef<number | null>(null);
  /** Position kept across a reload of the same file (after a network error). */
  const keepRef = useRef(0);
  /** Counts the listener's choices of a place or a reciter: an answer that comes late gives way to a newer one. */
  const choice = useRef(0);
  const timingCache = useRef(new Map<string, Promise<TimedAyah[] | null>>());
  /** The second heard last: a clock that runs shows that the file plays. */
  const clock = useRef(0);
  const [time, setTime] = useState(0);
  const [muted, setMuted] = useState(false);
  const [menu, setMenu] = useState<null | "main" | "reciters">(null);
  /** The list of reciters was opened from the options («back» leads there), not from the reciter's name. */
  const [fromOptions, setFromOptions] = useState(false);
  const [duration, setDuration] = useState(0);
  // The options sheet; the phone Back button closes it.
  useEffect(() => {
    if (!menu) return;
    if (!(history.state as { kunuzPanel?: boolean } | null)?.kunuzPanel)
      history.pushState({ ...(history.state as object | null), kunuzPanel: true }, "");
    const onPop = (e: PopStateEvent) => {
      e.stopImmediatePropagation();
      setMenu(null);
    };
    window.addEventListener("popstate", onPop, { capture: true, once: true });
    return () => window.removeEventListener("popstate", onPop, { capture: true });
  }, [menu]);
  const closeMenu = () => {
    if ((history.state as { kunuzPanel?: boolean } | null)?.kunuzPanel) history.back();
    else setMenu(null);
  };
  useEffect(() => {
    if (audioRef.current) audioRef.current.muted = muted;
  }, [muted]);
  /** The full "now playing" view (title tap): surah, reciter, the ayah being recited and big controls. */
  const [full, setFull] = useState(false);
  const npClose = useRef<HTMLButtonElement>(null);
  const npBox = useRef<HTMLDivElement>(null);
  const sheetBox = useRef<HTMLDivElement>(null);
  const expandBtn = useRef<HTMLButtonElement>(null);
  const optionsBtn = useRef<HTMLButtonElement>(null);
  const reciterBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (full) npClose.current?.focus();
  }, [full]);
  useEffect(() => {
    if (!full) return;
    if (!(history.state as { kunuzPanel?: boolean } | null)?.kunuzPanel)
      history.pushState({ ...(history.state as object | null), kunuzPanel: true }, "");
    const onPop = (e: PopStateEvent) => {
      e.stopImmediatePropagation();
      setFull(false);
    };
    window.addEventListener("popstate", onPop, { capture: true, once: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeFull();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("popstate", onPop, { capture: true });
      window.removeEventListener("keydown", onKey);
    };
  }, [full]);
  /* Focus for keyboard and screen reader users: the options sheet takes it when it opens (and when it
     turns to the reciters), Tab stays inside the open sheet, Escape closes it, and the button that
     opened a sheet gets the focus back. */
  const lastOpen = useRef<"menu" | "who" | "full" | null>(null);
  useEffect(() => {
    const now = menu ? (menu === "reciters" && !fromOptions ? "who" : "menu") : full ? "full" : null;
    const before = lastOpen.current;
    lastOpen.current = now;
    const inSheet = sheetBox.current?.contains(document.activeElement);
    if (menu && !inSheet) sheetBox.current?.focus({ preventScroll: true });
    if (now === null && before && (!document.activeElement || document.activeElement === document.body))
      ({ menu: optionsBtn, who: reciterBtn, full: expandBtn })[before].current?.focus({
        preventScroll: true,
      });
    if (!now) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && now !== "full") closeMenu();
      const box = (now === "full" ? npBox : sheetBox).current;
      if (box) keepTabInside(box, e);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu, full, fromOptions]);
  const closeFull = () => {
    if ((history.state as { kunuzPanel?: boolean } | null)?.kunuzPanel) history.back();
    else setFull(false);
  };
  const [toast, setToast] = useState<string | null>(null);
  const [online, setOnline] = useState(true);

  const track = currentTrack(state);
  const url = currentUrl(state);
  const surahName = useCallback(
    (n: number) => {
      const s = catalogRef.current?.surahs[n - 1];
      const prefix = labels["quran.surah"] ?? "";
      return s ? `${prefix} ${locale === "ar" ? s.ar : s.en}`.trim() : `${prefix} ${n}`;
    },
    [labels, locale],
  );

  const buildQueue = useCallback(
    (rec: CatalogRecitation): Track[] =>
      recitationQueue(
        {
          reciterId: rec.reciterId,
          recitationId: rec.id,
          reciterName: locale === "ar" ? rec.reciterAr : (rec.reciterEn ?? rec.reciterAr),
          server: rec.server,
          surahs: rec.surahs,
        },
        surahName,
      ).map((t) =>
        // A surah saved on this device plays from the saved copy first (works offline).
        isDownloaded(t.recitationId, t.surah)
          ? { ...t, urls: [offlineAudioUrl(t.recitationId, t.surah), ...t.urls] }
          : t,
      ),
    [locale, surahName],
  );

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3500);
  };

  /** Ayah timing of a recitation's surah (null when that recitation has none). */
  const timing = useCallback((recitationId: number, surah: number): Promise<TimedAyah[] | null> => {
    const key = `${recitationId}:${surah}`;
    let p = timingCache.current.get(key);
    if (!p) {
      p = fetch(`/audio-timing/${recitationId}/${surah}.json`)
        .then((r) => {
          if (r.status === 404) return null;
          if (!r.ok) throw new Error(`HTTP ${r.status}`); // asked again next time
          return (r.json() as Promise<{ ayahs: TimedAyah[] }>).then((b) => b.ayahs);
        })
        .catch(() => {
          timingCache.current.delete(key);
          return null;
        });
      timingCache.current.set(key, p);
    }
    return p;
  }, []);

  /**
   * Start a recitation at a surah (or its first surah), optionally at an ayah when that recitation
   * has ayah timing. Falls back to the default recitation when the surah is missing.
   */
  const start = useCallback(
    async (
      recitationId: number | null,
      surah: number | null,
      ayah?: number,
      opts: { atMs?: number; frac?: number; autoplay?: boolean; strict?: boolean } = {},
    ) => {
      const mine = ++choice.current;
      let catalog: Catalog;
      try {
        catalog = await loadCatalog(catalogUrl);
      } catch (err) {
        console.error("[kunuz-al-mihrab] audio catalogue unavailable", err);
        flash(L("player.error"));
        return;
      }
      if (mine !== choice.current) return;
      catalogRef.current = catalog;
      const preferred = recitationId ?? read<number | null>(KEYS.recitation, null) ?? defaultRecitationId;
      let rec = catalog.recitations.find((r) => r.id === preferred) ?? null;
      if (opts.strict && (!rec || (surah !== null && !rec.surahs.includes(surah)))) {
        flash(L("player.notInRecitation"));
        return;
      }
      if (!rec || (surah !== null && !rec.surahs.includes(surah)))
        rec = catalog.recitations.find((r) => r.id === defaultRecitationId) ?? null;
      if (!rec) {
        flash(L("player.error"));
        return;
      }
      const tracks = buildQueue(rec);
      const index =
        surah === null
          ? 0
          : Math.max(
              0,
              tracks.findIndex((t) => t.surah === surah),
            );
      let resumeAt = opts.atMs !== undefined ? opts.atMs / 1000 : 0;
      if (surah !== null && ayah !== undefined && ayah > 1 && opts.atMs === undefined) {
        const at = (await timing(rec.id, surah))?.find((x) => x.ayah === ayah)?.start;
        if (mine !== choice.current) return;
        if (at !== undefined) resumeAt = at / 1000;
        else flash(L("player.fromStart"));
      }
      recitationRef.current = rec;
      fracRef.current = opts.frac ?? null;
      if (ayah !== undefined) {
        // `resumeAt` is applied when a file loads. This one may be loaded already: move in it now.
        const a = audioRef.current;
        const file = tracks[index]?.urls[0];
        keepRef.current = 0;
        if (a && file && a.readyState > 0 && holds(a, file)) a.currentTime = resumeAt;
      }
      dispatch({ type: "load", tracks, startIndex: index, autoplay: opts.autoplay ?? true, resumeAt });
    },
    [buildQueue, catalogUrl, defaultRecitationId, timing],
  );

  /**
   * Another reciter, same place: continues from the same ayah (and the same point inside it) when
   * both recitations have ayah timing; otherwise from the same share of the surah.
   */
  const switchTo = useCallback(
    async (id: number) => {
      const s = stateRef.current;
      const t = currentTrack(s);
      const a = audioRef.current;
      if (!t || !a) return;
      const mine = ++choice.current;
      if (t.recitationId === id) return;
      const keepPlaying = s.status === "playing" || s.status === "loading";
      // While the file chosen last is still on its way, the place is the one it will start at.
      const coming = a.readyState === 0;
      const ms = (coming ? s.resumeAt : a.currentTime) * 1000;
      const [from, to] = await Promise.all([timing(t.recitationId, t.surah), timing(id, t.surah)]);
      if (mine !== choice.current) return;
      let atMs: number | undefined;
      let frac: number | undefined;
      if (from?.length && to?.length) {
        if (ms < (from[0]?.start ?? 0)) atMs = 0;
        else {
          const cur = from.find((x) => x.start <= ms && ms < x.end) ?? from[from.length - 1];
          const target = cur ? to.find((x) => x.ayah === cur.ayah) : undefined;
          if (cur && target) {
            const f = Math.min(1, Math.max(0, (ms - cur.start) / Math.max(1, cur.end - cur.start)));
            atMs = target.start + f * (target.end - target.start);
          }
        }
      }
      if (atMs === undefined) {
        const whole = coming ? (from?.at(-1)?.end ?? 0) : a.duration * 1000;
        if (coming && fracRef.current !== null) frac = fracRef.current;
        else if (whole > 0 && Number.isFinite(whole)) frac = Math.min(1, ms / whole);
      }
      await start(id, t.surah, undefined, { atMs, frac, autoplay: keepPlaying, strict: true });
    },
    [start, timing],
  );

  /** The previous / next ayah (or 10 seconds when this recitation has no ayah timing). */
  const stepAyah = async (dir: 1 | -1) => {
    const t = currentTrack(stateRef.current);
    const a = audioRef.current;
    if (!t || !a) return;
    const list = await timing(t.recitationId, t.surah);
    const ms = a.currentTime * 1000;
    if (!list?.length) {
      a.currentTime = Math.max(0, Math.min(a.duration || 0, a.currentTime + dir * 10));
      return;
    }
    let i = list.findIndex((x) => x.start <= ms && ms < x.end);
    if (i === -1) i = ms < (list[0]?.start ?? 0) ? -1 : list.length - 1;
    if (dir === 1) {
      const next = list[i + 1];
      if (next) a.currentTime = next.start / 1000;
      else dispatch({ type: "next" });
    } else {
      const cur = list[i];
      if (cur && ms - cur.start > 1500) a.currentTime = cur.start / 1000;
      else a.currentTime = (list[i - 1]?.start ?? 0) / 1000;
    }
  };

  // The ayah being recited (recitations with ayah timing), shown in the bar and the full view.
  /** undefined while loading, null when this recitation has no ayah timing. */
  const [timed, setTimed] = useState<TimedAyah[] | null | undefined>(undefined);
  const trackKey = track ? `${track.recitationId}:${track.surah}` : "";
  useEffect(() => {
    setTimed(undefined);
    if (!track) return;
    let alive = true;
    void timing(track.recitationId, track.surah).then((list) => alive && setTimed(list));
    return () => {
      alive = false;
    };
  }, [trackKey, timing]);
  const curAyah = useMemo(() => {
    if (!timed?.length) return null;
    const ms = time * 1000;
    if (ms < (timed[0]?.start ?? 0)) return null;
    let lo = 0;
    let hi = timed.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if ((timed[mid]?.start ?? 0) <= ms) lo = mid;
      else hi = mid - 1;
    }
    return timed[lo]?.ayah ?? null;
  }, [timed, time]);
  const ayahCount = timed?.length ? (timed[timed.length - 1]?.ayah ?? null) : null;
  // The surah's text for the full view (a small static file per surah).
  const [texts, setTexts] = useState<{ surah: number; list: Map<number, string> } | null>(null);
  useEffect(() => {
    if (!full || !track || texts?.surah === track.surah) return;
    let alive = true;
    fetch(`/data/surah/${track.surah}.json`)
      .then((r) => (r.ok ? (r.json() as Promise<{ a: number; t: string }[]>) : []))
      .then((rows) => alive && setTexts({ surah: track.surah, list: new Map(rows.map((x) => [x.a, x.t])) }))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [full, track?.surah]);
  const fmtNum = (n: number) => n.toLocaleString(locale === "ar" ? "ar-EG" : locale);
  const ayahLabel = (n: number) => L("player.ayahN").replace("{n}", fmtNum(n));

  useEffect(() => {
    const onRecitation = (e: Event) => {
      const id = (e as CustomEvent<number>).detail;
      if (typeof id === "number") void switchTo(id);
    };
    window.addEventListener("kunuz:recitation", onRecitation);
    return () => window.removeEventListener("kunuz:recitation", onRecitation);
  }, [switchTo]);

  /**
   * Quran radio (pages/[locale]/radio.astro): a long, shuffled stream that plays on its own.
   *   "mix"        — any reciter, any surah;
   *   "reciter:ID" — one recitation, its surahs in random order;
   *   "surah:N"    — one surah by many reciters.
   */
  const radio = useCallback(
    async (station: string) => {
      let catalog: Catalog;
      try {
        catalog = await loadCatalog(catalogUrl);
      } catch {
        flash(L("player.error"));
        return;
      }
      catalogRef.current = catalog;
      const all = catalog.recitations.filter((r) => r.surahs.length > 0);
      const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]!;
      const shuffle = <T,>(xs: T[]) => {
        const a = [...xs];
        for (let i = a.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [a[i], a[j]] = [a[j]!, a[i]!];
        }
        return a;
      };
      let tracks: Track[] = [];
      const [kind, arg] = station.split(":");
      if (kind === "reciter") {
        const rec = all.find((r) => r.id === Number(arg));
        if (rec) tracks = shuffle(buildQueue(rec));
      } else if (kind === "surah") {
        const n = Number(arg);
        tracks = shuffle(all.filter((r) => r.surahs.includes(n)))
          .slice(0, 40)
          .flatMap((r) => buildQueue(r).filter((t) => t.surah === n));
      } else {
        const seen = new Set<string>();
        for (let i = 0; i < 400 && tracks.length < 40; i++) {
          const rec = pick(all);
          const t = pick(buildQueue(rec));
          if (!seen.has(t.id)) {
            seen.add(t.id);
            tracks.push(t);
          }
        }
      }
      if (tracks.length === 0) {
        flash(L("player.error"));
        return;
      }
      dispatch({ type: "load", tracks, startIndex: 0, autoplay: true, resumeAt: 0 });
      dispatch({ type: "setRepeat", mode: "all" });
    },
    [buildQueue, catalogUrl],
  );

  useEffect(() => {
    const onRadio = (e: Event) => void radio(String((e as CustomEvent<string>).detail ?? "mix"));
    window.addEventListener("kunuz:radio", onRadio);
    return () => window.removeEventListener("kunuz:radio", onRadio);
  }, [radio]);

  /** The list of reciters, from the options or straight from the reciter's name. */
  const openReciters = (from: "options" | "name") => {
    setFromOptions(from === "options");
    setFull(false);
    setMenu("reciters");
  };
  const chooseReciter = (id: number) => {
    closeMenu();
    if (id === currentTrack(stateRef.current)?.recitationId) return;
    write(KEYS.recitation, id);
    window.dispatchEvent(new CustomEvent("kunuz:recitation", { detail: id }));
  };

  // Delegated clicks from anywhere on the site (works across view transitions).
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>(
        "[data-play-surah],[data-play-recitation],[data-set-recitation],[data-play-ayah]",
      );
      if (!el) return;
      e.preventDefault();
      if (el.dataset.setRecitation) {
        write(KEYS.recitation, Number(el.dataset.setRecitation));
        flash(el.dataset.doneLabel ?? "✓");
        return;
      }
      if (el.dataset.playAyah) {
        const [s, a] = el.dataset.playAyah.split(":").map(Number);
        if (s && a) void start(null, s, a);
        return;
      }
      const rec = el.dataset.playRecitation ? Number(el.dataset.playRecitation) : null;
      const surah = el.dataset.playSurah ? Number(el.dataset.playSurah) : null;
      void start(rec, surah);
    };
    document.addEventListener("click", onClick);
    // Memorization mode (scripts/memorize.ts) drives the player with these events.
    const onPlayAyah = (e: Event) => {
      const d = (e as CustomEvent<{ surah: number; ayah: number }>).detail;
      if (d?.surah && d.ayah) void start(null, d.surah, d.ayah);
    };
    const onControl = (e: Event) => {
      const d = (e as CustomEvent<{ action: "seek" | "pause" | "play"; ms?: number }>).detail;
      const a = audioRef.current;
      if (!d || !a) return;
      if (d.action === "seek" && d.ms !== undefined) a.currentTime = d.ms / 1000;
      else if (d.action === "pause") dispatch({ type: "pause" });
      else if (d.action === "play") dispatch({ type: "play" });
    };
    window.addEventListener("kunuz:play-ayah", onPlayAyah);
    window.addEventListener("kunuz:control", onControl);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("kunuz:play-ayah", onPlayAyah);
      window.removeEventListener("kunuz:control", onControl);
    };
  }, [start]);

  // Restore the last session (paused, at the saved position).
  useEffect(() => {
    const saved = read<SavedPlayer | null>(KEYS.player, null);
    if (!saved) return;
    loadCatalog(catalogUrl)
      .then((catalog) => {
        catalogRef.current = catalog;
        const rec = catalog.recitations.find((r) => r.id === saved.recitationId);
        if (!rec) return;
        recitationRef.current = rec;
        const tracks = buildQueue(rec).filter((t) => saved.surahs.includes(t.surah));
        if (tracks.length === 0) return;
        dispatch({ type: "setRepeat", mode: saved.repeat });
        dispatch({ type: "setSpeed", speed: saved.speed });
        dispatch({
          type: "load",
          tracks,
          startIndex: Math.min(saved.index, tracks.length - 1),
          resumeAt: saved.time,
          autoplay: false,
        });
      })
      .catch((err: unknown) => console.warn("[kunuz-al-mihrab] could not restore player", err));
  }, []);

  // Drive the <audio> element from state.
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    if (!url) {
      if (a.src) {
        a.removeAttribute("src");
        a.load();
      }
      return;
    }
    if (state.status === "loading") {
      // Once the listener presses play, let the browser buffer ahead freely (the page starts with
      // "metadata" so a restored, paused player downloads nothing).
      a.preload = "auto";
      // Same file, already loaded and healthy (play after pause): continue from where it stopped.
      // Reload only for a new file or after an error / retry.
      if (!holds(a, url)) a.src = url;
      else if (a.error || state.attempts > 0 || a.readyState === 0) {
        if (a.currentTime > 0 && stateRef.current.resumeAt === 0) keepRef.current = a.currentTime;
        a.load();
      } else if (a.ended) a.currentTime = 0;
      a.playbackRate = state.speed;
      a.play()
        .then(() => {
          // A file that was playing all along sends no new "playing" event.
          const s = stateRef.current;
          if (s.status === "loading" && currentUrl(s) === url && !a.paused) dispatch({ type: "playing" });
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === "NotAllowedError") dispatch({ type: "pause" });
          else if (!(err instanceof DOMException && err.name === "AbortError"))
            console.warn("[kunuz-al-mihrab] play() rejected", err);
        });
    } else if (state.status === "paused") {
      if (!holds(a, url)) a.src = url;
      if (!a.paused) a.pause();
    }
  }, [state.status, url, state.sourceIndex, state.attempts, state.speed]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = state.speed;
  }, [state.speed]);

  // Retry scheduling and connectivity.
  useEffect(() => {
    if (state.status !== "retrying" || state.error === "offline") return;
    const id = window.setTimeout(() => dispatch({ type: "retryNow" }), retryDelayMs(state.attempts));
    return () => window.clearTimeout(id);
  }, [state.status, state.attempts, state.error]);

  useEffect(() => {
    const up = () => {
      setOnline(true);
      dispatch({ type: "online" });
    };
    const down = () => setOnline(false);
    setOnline(navigator.onLine);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);

  // Sleep timer.
  useEffect(() => {
    if (state.sleepAt === null) return;
    const id = window.setInterval(() => dispatch({ type: "tick", now: Date.now() }), 1000);
    return () => window.clearInterval(id);
  }, [state.sleepAt]);

  // Persist position for resume.
  useEffect(() => {
    const save = () => {
      const s = stateRef.current;
      const t = currentTrack(s);
      const rec = recitationRef.current;
      if (!t || !rec) return;
      const order = s.queue.map((q) => q.surah);
      write(KEYS.player, {
        recitationId: rec.id,
        surahs: order,
        index: s.order[s.position] ?? 0,
        time: audioRef.current?.currentTime ?? 0,
        repeat: s.repeat,
        speed: s.speed,
      } satisfies SavedPlayer);
    };
    const id = window.setInterval(() => stateRef.current.status === "playing" && save(), 5000);
    window.addEventListener("pagehide", save);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("pagehide", save);
    };
  }, []);

  // Media Session (lock screen / headset controls).
  useEffect(() => {
    if (!("mediaSession" in navigator) || !track) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.subtitle,
      album: labels["player.region"] ?? "Kunuz Al Mihrab",
    });
    const ms = navigator.mediaSession;
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ["play", () => dispatch({ type: "play" })],
      ["pause", () => dispatch({ type: "pause" })],
      ["previoustrack", () => dispatch({ type: "prev" })],
      ["nexttrack", () => dispatch({ type: "next" })],
      [
        "seekto",
        (d) => {
          if (audioRef.current && d.seekTime !== undefined) audioRef.current.currentTime = d.seekTime;
        },
      ],
    ];
    for (const [action, h] of handlers) {
      try {
        ms.setActionHandler(action, h);
      } catch (err) {
        console.info(`[kunuz-al-mihrab] media session action ${action} unsupported`, err);
      }
    }
  }, [track, labels]);

  // Keyboard: Space/K toggles when no control has focus; J/L seek 10s.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (
        el.closest("input, textarea, select, button, a, [contenteditable]") ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey
      )
        return;
      if (!currentTrack(stateRef.current)) return;
      const a = audioRef.current;
      if (e.code === "Space" || e.key === "k") {
        e.preventDefault();
        dispatch({ type: stateRef.current.status === "playing" ? "pause" : "play" });
      } else if (a && (e.key === "j" || e.key === "l")) {
        a.currentTime = Math.max(0, Math.min(a.duration || 0, a.currentTime + (e.key === "l" ? 10 : -10)));
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const onPlaying = () => {
    dispatch({ type: "playing" });
    const t = currentTrack(stateRef.current);
    if (t) notify({ e: "play", s: t.surah, rid: t.recitationId });
    if (t)
      pushCapped<RecentAudio>(
        KEYS.recent,
        { recitationId: t.recitationId, reciterId: t.reciterId, surah: t.surah, at: Date.now() },
        (a, b) => a.recitationId === b.recitationId && a.surah === b.surah,
        30,
      );
  };
  const onError = () => {
    const a = audioRef.current;
    if (!a?.src || !currentTrack(stateRef.current)) return;
    const code = a.error?.code;
    const reason = code === 2 ? "network" : code === 3 ? "decode" : code === 4 ? "not_found" : "unknown";
    dispatch({ type: "mediaError", reason, online: navigator.onLine });
  };
  /**
   * "ended" right after a file starts is not a real end (seen on iPhone, inside other apps' browsers,
   * when the file cannot play there): treat it as a failure instead of jumping to the next track,
   * and stop if tracks keep "ending" one after another, so the player never races through a queue.
   */
  const endedAt = useRef<number[]>([]);
  const onEnded = () => {
    const a = audioRef.current;
    const early = !!a && Number.isFinite(a.duration) && a.duration > 5 && a.currentTime < a.duration - 3;
    const now = Date.now();
    endedAt.current = [...endedAt.current.filter((t) => now - t < 20_000), now];
    if (early || endedAt.current.length >= 3) {
      endedAt.current = [];
      dispatch({ type: "pause" });
      flash(L("player.error"));
      return;
    }
    dispatch({ type: "ended" });
  };
  const onLoadedMetadata = () => {
    const a = audioRef.current;
    const resume = stateRef.current.resumeAt;
    if (a && resume > 0 && resume < a.duration) a.currentTime = resume;
    else if (a && keepRef.current > 0 && keepRef.current < a.duration) a.currentTime = keepRef.current;
    else if (a && fracRef.current !== null && Number.isFinite(a.duration))
      a.currentTime = fracRef.current * a.duration;
    fracRef.current = null;
    keepRef.current = 0;
    setDuration(a?.duration ?? 0);
  };

  const playing = state.status === "playing";
  const statusText =
    !online || state.error === "offline"
      ? L("player.offline")
      : state.status === "retrying"
        ? L("player.retrying")
        : state.status === "error"
          ? L("player.error")
          : state.status === "loading"
            ? L("player.loading")
            : "";

  // A render helper (not a component) so the <select> is not remounted on every time update.
  const sleepSelect = (inline: boolean) => (
    <select
      className={inline ? "psel psel-inline" : "psel"}
      aria-label={L("player.sleep")}
      title={L("player.sleep")}
      value={state.sleepAt === null ? "0" : "on"}
      onChange={(e) =>
        dispatch({
          type: "setSleep",
          minutes: e.currentTarget.value === "0" ? null : Number(e.currentTarget.value),
          now: Date.now(),
        })
      }
    >
      <option value="0">{L("player.sleepOff")}</option>
      {state.sleepAt !== null && <option value="on" hidden>{`${L("player.sleep")} ✓`}</option>}
      {[15, 30, 45, 60].map((m) => (
        <option key={m} value={m}>{`${m} ${L("player.minutes")}`}</option>
      ))}
    </select>
  );

  return (
    <>
      <audio
        ref={audioRef}
        preload="metadata"
        onPlaying={onPlaying}
        onPause={() => stateRef.current.status === "playing" && dispatch({ type: "pause" })}
        onEnded={onEnded}
        onError={onError}
        onTimeUpdate={(e) => {
          const a = e.currentTarget;
          const at = a.currentTime;
          const ran = at - clock.current;
          clock.current = at;
          setTime(at);
          // After a move inside the loaded file Safari may say nothing: no "playing", no answer to play().
          // Only for the file that is asked for: the one before it may still run for a moment.
          const s = stateRef.current;
          const wanted = currentUrl(s);
          if (s.status === "loading" && wanted && holds(a, wanted) && a.readyState > 0)
            if (ran > 0 && ran < 2 && !a.paused && !a.seeking) dispatch({ type: "playing" });
          // Lets reading pages follow along with the recitation (scripts/follow-along.ts).
          const t = currentTrack(stateRef.current);
          window.dispatchEvent(
            new CustomEvent("kunuz:audio-time", {
              detail: t ? { recitationId: t.recitationId, surah: t.surah, ms: Math.round(at * 1000) } : null,
            }),
          );
        }}
        onDurationChange={(e) => setDuration(e.currentTarget.duration)}
        onLoadedMetadata={onLoadedMetadata}
        data-testid="audio"
      />
      {toast && (
        <div className="player-toast" role="status">
          {toast}
        </div>
      )}
      {/* Always on the page: a live region that arrives together with its words is often not read out. */}
      <p className="visually-hidden" role="status">
        {track ? statusText : ""}
      </p>
      {track && (
        <section className="player" aria-label={L("player.region")} data-status={state.status}>
          <div className="player-inner">
            <input
              className="player-range"
              type="range"
              min={0}
              max={Number.isFinite(duration) && duration > 0 ? duration : 0}
              step={1}
              value={Math.min(time, duration || 0)}
              aria-label={L("player.seek")}
              aria-valuetext={`${formatDuration(time)} / ${formatDuration(duration)}`}
              style={
                { "--p": `${duration > 0 ? Math.min(100, (time / duration) * 100) : 0}%` } as CSSProperties
              }
              onChange={(e) => {
                if (audioRef.current) audioRef.current.currentTime = Number(e.currentTarget.value);
              }}
            />
            <div className="player-meta">
              <span className="ptime">{formatDuration(time)}</span>
              <span className="player-now">
                <button
                  ref={expandBtn}
                  type="button"
                  className="player-read"
                  title={L("player.expand")}
                  aria-haspopup="dialog"
                  aria-expanded={full}
                  onClick={() => setFull(true)}
                  data-testid="player-expand"
                >
                  <strong data-testid="player-title">{track.title}</strong>
                  {curAyah !== null && <span className="pa-chip">{ayahLabel(curAyah)}</span>}
                </button>
                <button
                  ref={reciterBtn}
                  type="button"
                  className="player-who"
                  title={L("player.chooseReciter")}
                  aria-label={`${L("player.chooseReciter")}: ${track.subtitle}`}
                  aria-haspopup="dialog"
                  aria-expanded={menu === "reciters"}
                  onClick={() => openReciters("name")}
                  data-testid="player-reciter"
                >
                  <span className="pr-sub">{track.subtitle}</span>
                  <Svg d={ICON.down} />
                </button>
              </span>
              <span className="ptime">{formatDuration(duration)}</span>
            </div>
            {statusText && (
              <p className="player-status">
                {statusText}
                {state.status === "error" && (
                  <button type="button" className="link-btn" onClick={() => dispatch({ type: "play" })}>
                    {L("player.retry")}
                  </button>
                )}
              </p>
            )}
            <div className="player-row">
              <button
                ref={optionsBtn}
                type="button"
                className="pbtn"
                aria-label={L("player.options")}
                title={L("player.options")}
                aria-expanded={menu !== null}
                aria-haspopup="dialog"
                data-testid="player-options"
                onClick={() => (menu ? closeMenu() : setMenu("main"))}
              >
                <Svg d={ICON.more} />
              </button>
              <button
                type="button"
                className="pbtn"
                aria-label={muted ? L("player.unmute") : L("player.mute")}
                title={muted ? L("player.unmute") : L("player.mute")}
                onClick={() => setMuted((m) => !m)}
              >
                <Svg d={muted ? ICON.muted : ICON.volume} />
              </button>
              <button
                type="button"
                className="pbtn"
                aria-label={L("player.prevAyah")}
                title={L("player.prevAyah")}
                onClick={() => void stepAyah(-1)}
              >
                <Svg d={ICON.rewind} flip />
              </button>
              <button
                type="button"
                className="pbtn play"
                aria-label={playing ? L("player.pause") : L("player.play")}
                title={playing ? L("player.pause") : L("player.play")}
                onClick={() => dispatch({ type: playing ? "pause" : "play" })}
                data-testid="player-toggle"
              >
                <Svg d={playing ? ICON.pause : ICON.play} />
              </button>
              <button
                type="button"
                className="pbtn"
                aria-label={L("player.nextAyah")}
                title={L("player.nextAyah")}
                onClick={() => void stepAyah(1)}
              >
                <Svg d={ICON.forward} flip />
              </button>
              <button
                type="button"
                className="pbtn"
                aria-label={L("player.close")}
                title={L("player.close")}
                onClick={() => {
                  audioRef.current?.pause();
                  write(KEYS.player, null);
                  dispatch({ type: "load", tracks: [] });
                  window.dispatchEvent(new CustomEvent("kunuz:audio-time", { detail: null }));
                }}
              >
                <Svg d={ICON.close} />
              </button>
            </div>
          </div>
        </section>
      )}
      {track && full && (
        <>
          <div className="player-scrim np-scrim" aria-hidden="true" onClick={closeFull} />
          <div ref={npBox} className="np" role="dialog" aria-modal="true" aria-label={L("player.nowPlaying")}>
            <div className="np-head">
              <button
                ref={npClose}
                type="button"
                className="pbtn"
                aria-label={L("player.collapse")}
                title={L("player.collapse")}
                onClick={closeFull}
              >
                <Svg d={ICON.down} />
              </button>
              <span className="np-kicker">{L("player.nowPlaying")}</span>
              <button
                type="button"
                className="pbtn"
                aria-label={L("player.options")}
                title={L("player.options")}
                onClick={() => {
                  setFull(false);
                  setMenu("main");
                }}
              >
                <Svg d={ICON.more} />
              </button>
            </div>
            <div className="np-name" aria-hidden="true">
              {`${String(track.surah).padStart(3, "0")} surah`}
            </div>
            <p className="np-title">{track.title}</p>
            <p className="np-reciter">
              <button
                type="button"
                className="np-who"
                title={L("player.chooseReciter")}
                aria-haspopup="dialog"
                onClick={() => openReciters("name")}
              >
                <span className="visually-hidden">{L("player.chooseReciter")}: </span>
                <span>
                  {track.subtitle}
                  {recitationRef.current && (
                    <span>
                      {" "}
                      ·{" "}
                      {locale === "ar"
                        ? recitationRef.current.nameAr
                        : (recitationRef.current.nameEn ?? recitationRef.current.nameAr)}
                    </span>
                  )}
                </span>
                <Svg d={ICON.down} />
              </button>
            </p>
            {/* Not a live region: a screen reader would talk over the recitation at every ayah. */}
            <div className="np-ayah">
              {curAyah !== null ? (
                // Owner request 2026-12-18: tapping the ayah opens its mushaf page, where it is lit.
                <a
                  className="np-ayah-link"
                  href={`/${locale}/quran/${track.surah}?at=${track.surah}:${curAyah}`}
                  title={L("player.openMushafAt")}
                  onClick={(e) => {
                    setFull(false);
                    if (mushafBoxOf(track.surah, curAyah)) {
                      e.preventDefault();
                      window.dispatchEvent(
                        new CustomEvent(OPEN_MUSHAF, { detail: { surah: track.surah, ayah: curAyah } }),
                      );
                    }
                  }}
                >
                  <span className="np-ayah-no">
                    {ayahCount
                      ? L("player.ayahOf").replace("{n}", fmtNum(curAyah)).replace("{m}", fmtNum(ayahCount))
                      : ayahLabel(curAyah)}
                  </span>
                  {texts?.surah === track.surah && texts.list.get(curAyah) && (
                    <p className="np-text" lang="ar" dir="rtl">
                      {texts.list.get(curAyah)}
                    </p>
                  )}
                  <span className="np-ayah-go">
                    <Svg d={ICON.pageView} />
                    {L("player.openMushafAt")}
                  </span>
                </a>
              ) : (
                <span className="np-ayah-no">{timed === null ? L("player.noTiming") : ""}</span>
              )}
            </div>
            <input
              className="player-range np-range"
              type="range"
              min={0}
              max={Number.isFinite(duration) && duration > 0 ? duration : 0}
              step={1}
              value={Math.min(time, duration || 0)}
              aria-label={L("player.seek")}
              aria-valuetext={`${formatDuration(time)} / ${formatDuration(duration)}`}
              style={
                { "--p": `${duration > 0 ? Math.min(100, (time / duration) * 100) : 0}%` } as CSSProperties
              }
              onChange={(e) => {
                if (audioRef.current) audioRef.current.currentTime = Number(e.currentTarget.value);
              }}
            />
            <div className="np-times">
              <span>{formatDuration(time)}</span>
              <span>{formatDuration(duration)}</span>
            </div>
            {statusText && <p className="player-status">{statusText}</p>}
            <div className="np-controls">
              <button type="button" className="np-btn" onClick={() => void stepAyah(-1)}>
                <Svg d={ICON.rewind} flip />
                <span>{L("player.prevAyah")}</span>
              </button>
              <button
                type="button"
                className="np-btn np-play"
                aria-label={playing ? L("player.pause") : L("player.play")}
                onClick={() => dispatch({ type: playing ? "pause" : "play" })}
              >
                <Svg d={playing ? ICON.pause : ICON.play} />
              </button>
              <button type="button" className="np-btn" onClick={() => void stepAyah(1)}>
                <Svg d={ICON.forward} flip />
                <span>{L("player.nextAyah")}</span>
              </button>
            </div>
            <div className="np-surahs">
              <button type="button" className="chip" onClick={() => dispatch({ type: "prev" })}>
                {L("player.prevSurah")}
              </button>
              <button type="button" className="chip" onClick={() => dispatch({ type: "next" })}>
                {L("player.nextSurah")}
              </button>
            </div>
            <a
              className="np-read"
              href={`/${locale}/quran/${track.surah}${curAyah ? `#v${track.surah}-${curAyah}` : ""}`}
              onClick={(e) => {
                setFull(false);
                if (location.pathname === `/${locale}/quran/${track.surah}`) {
                  e.preventDefault();
                  window.dispatchEvent(new CustomEvent("kunuz:follow-now"));
                }
              }}
            >
              <Svg d={ICON.book} />
              {curAyah ? L("player.openAtAyah") : L("player.read")}
            </a>
          </div>
        </>
      )}
      {track && menu && (
        <>
          <div className="player-scrim" aria-hidden="true" onClick={closeMenu} />
          <div
            ref={sheetBox}
            className={menu === "reciters" ? "player-sheet is-list" : "player-sheet"}
            role="dialog"
            aria-modal="true"
            aria-label={L(menu === "main" ? "player.options" : "player.chooseReciter")}
            tabIndex={-1}
          >
            {menu === "main" ? (
              <>
                <div className="sheet-head">
                  <strong>{L("player.options")}</strong>
                  <button
                    type="button"
                    className="pbtn"
                    aria-label={L("player.closeMenu")}
                    onClick={closeMenu}
                  >
                    <Svg d={ICON.close} />
                  </button>
                </div>
                <button type="button" className="sheet-link" onClick={() => openReciters("options")}>
                  <span>{L("player.chooseReciter")}</span>
                  <span className="muted">{track.subtitle}</span>
                  <span className="chev" aria-hidden="true">
                    ‹
                  </span>
                </button>
                <div className="sheet-row">
                  <span className="sheet-label">{L("player.speed")}</span>
                  <span className="chips" role="group" aria-label={L("player.speed")}>
                    {SPEEDS.map((v) => (
                      <button
                        key={v}
                        type="button"
                        className="chip"
                        aria-pressed={state.speed === v}
                        onClick={() => dispatch({ type: "setSpeed", speed: v })}
                      >
                        {v}×
                      </button>
                    ))}
                  </span>
                </div>
                <div className="sheet-row">
                  <span className="sheet-label">{L("player.repeat")}</span>
                  <span className="chips" role="group" aria-label={L("player.repeat")}>
                    {(["off", "one", "all"] as RepeatMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        className="chip"
                        data-repeat={m}
                        aria-pressed={state.repeat === m}
                        onClick={() => dispatch({ type: "setRepeat", mode: m })}
                      >
                        {
                          {
                            off: L("player.repeatOff"),
                            one: L("player.repeatOne"),
                            all: L("player.repeatAll"),
                          }[m]
                        }
                      </button>
                    ))}
                  </span>
                </div>
                <label className="sheet-row">
                  <span className="sheet-label">{L("player.sleep")}</span>
                  {sleepSelect(false)}
                </label>
                <div className="sheet-row">
                  <span className="sheet-label">{L("player.surahNav")}</span>
                  <span className="chips" role="group" aria-label={L("player.surahNav")}>
                    <button type="button" className="chip" onClick={() => dispatch({ type: "prev" })}>
                      {L("player.prevSurah")}
                    </button>
                    <button type="button" className="chip" onClick={() => dispatch({ type: "next" })}>
                      {L("player.nextSurah")}
                    </button>
                    <button
                      type="button"
                      className="chip"
                      aria-pressed={state.shuffle}
                      onClick={() => dispatch({ type: "toggleShuffle", seed: Date.now() })}
                    >
                      {L("player.shuffle")}
                    </button>
                  </span>
                </div>
                <details className="sheet-queue">
                  <summary>{L("player.queue")}</summary>
                  <ol className="player-queue">
                    {state.order.map((qi, pos) => {
                      const q = state.queue[qi];
                      if (!q) return null;
                      return (
                        <li key={q.id}>
                          <button
                            type="button"
                            aria-current={pos === state.position ? "true" : undefined}
                            onClick={() => dispatch({ type: "jump", queueIndex: qi })}
                          >
                            {q.title}
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </details>
              </>
            ) : (
              <>
                <div className="sheet-head">
                  {fromOptions && (
                    <button
                      type="button"
                      className="pbtn back"
                      aria-label={L("player.back")}
                      onClick={() => setMenu("main")}
                    >
                      <span aria-hidden="true">›</span>
                    </button>
                  )}
                  <strong>{L("player.chooseReciter")}</strong>
                  <button
                    type="button"
                    className="pbtn"
                    aria-label={L("player.closeMenu")}
                    onClick={closeMenu}
                  >
                    <Svg d={ICON.close} />
                  </button>
                </div>
                <ReciterList
                  surah={track.surah}
                  chosen={track.recitationId}
                  loading={L("player.loading")}
                  onPick={chooseReciter}
                  onError={() => flash(L("player.error"))}
                />
              </>
            )}
          </div>
        </>
      )}
    </>
  );
}
