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
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { loadCatalog, type Catalog, type CatalogRecitation } from "../../lib/catalog";
import { notify } from "../../lib/notify";
import { isDownloaded, offlineAudioUrl } from "../../lib/offline-audio";
import { KEYS, pushCapped, read, write, type RecentAudio } from "../../lib/storage";
import "./player.css";

interface Props {
  locale: "ar" | "en";
  labels: Record<string, string>;
  catalogUrl: string;
  defaultRecitationId: number;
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
  play: "M8 5v14l11-7z",
  pause: "M6 5h4v14H6zM14 5h4v14h-4z",
  prev: "M6 6h2v12H6zM9.5 12l8.5 6V6z",
  next: "M16 6h2v12h-2zM6 18l8.5-6L6 6z",
  repeat: "M7 7h10v3l4-4-4-4v3H5v6h2zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2z",
  shuffle:
    "M10.6 9.2 5.4 4 4 5.4l5.2 5.2zM14.5 4l2 2L4 18.6 5.4 20 18 7.5l2 2V4zm.3 9.4-1.4 1.4 3.1 3.1-2 2H20v-5.5l-2 2z",
  list: "M4 6h16v2H4zm0 5h16v2H4zm0 5h10v2H4z",
  close:
    "M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7 2.9 18.3 9.2 12 2.9 5.7 4.3 4.3l6.3 6.3 6.3-6.3z",
};
/** Media controls keep their LTR orientation in RTL layouts (platform convention). */
const Svg = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d={d} fill="currentColor" />
  </svg>
);

export default function AudioPlayer({ locale, labels, catalogUrl, defaultRecitationId }: Props) {
  const L = (k: string) => labels[k] ?? k;
  const [state, dispatch] = useReducer(playerReducer, initialPlayerState);
  const stateRef = useRef<PlayerState>(state);
  stateRef.current = state;
  const audioRef = useRef<HTMLAudioElement>(null);
  const catalogRef = useRef<Catalog | null>(null);
  const recitationRef = useRef<CatalogRecitation | null>(null);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [showQueue, setShowQueue] = useState(false);
  // Phones: a small player by default; tap to open the full controls (Back closes them again).
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (!expanded) return;
    history.pushState({ ...(history.state as object | null), kunuzPanel: true }, "");
    const onPop = (e: PopStateEvent) => {
      e.stopImmediatePropagation();
      setExpanded(false);
      setShowQueue(false);
    };
    window.addEventListener("popstate", onPop, { capture: true, once: true });
    return () => window.removeEventListener("popstate", onPop, { capture: true });
  }, [expanded]);
  const collapse = () => {
    if ((history.state as { kunuzPanel?: boolean } | null)?.kunuzPanel) history.back();
    else setExpanded(false);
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

  /**
   * Start a recitation at a surah (or its first surah), optionally at an ayah when that recitation
   * has ayah timing. Falls back to the default recitation when the surah is missing.
   */
  const start = useCallback(
    async (recitationId: number | null, surah: number | null, ayah?: number) => {
      let catalog: Catalog;
      try {
        catalog = await loadCatalog(catalogUrl);
      } catch (err) {
        console.error("[kunuz-al-mihrab] audio catalogue unavailable", err);
        flash(L("player.error"));
        return;
      }
      catalogRef.current = catalog;
      const preferred = recitationId ?? read<number | null>(KEYS.recitation, null) ?? defaultRecitationId;
      let rec = catalog.recitations.find((r) => r.id === preferred) ?? null;
      if (!rec || (surah !== null && !rec.surahs.includes(surah)))
        rec = catalog.recitations.find((r) => r.id === defaultRecitationId) ?? null;
      if (!rec) {
        flash(L("player.error"));
        return;
      }
      recitationRef.current = rec;
      const tracks = buildQueue(rec);
      const index =
        surah === null
          ? 0
          : Math.max(
              0,
              tracks.findIndex((t) => t.surah === surah),
            );
      let resumeAt = 0;
      if (surah !== null && ayah !== undefined && ayah > 1) {
        try {
          const r = await fetch(`/audio-timing/${rec.id}/${surah}.json`);
          const body = r.ok ? ((await r.json()) as { ayahs: { ayah: number; start: number }[] }) : null;
          const at = body?.ayahs.find((x) => x.ayah === ayah)?.start;
          if (at !== undefined) resumeAt = at / 1000;
          else flash(L("player.fromStart"));
        } catch {
          flash(L("player.fromStart"));
        }
      }
      dispatch({ type: "load", tracks, startIndex: index, autoplay: true, resumeAt });
    },
    [buildQueue, catalogUrl, defaultRecitationId],
  );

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
      if (a.src !== url) a.src = url;
      else a.load();
      a.playbackRate = state.speed;
      a.play().catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "NotAllowedError") dispatch({ type: "pause" });
        else if (!(err instanceof DOMException && err.name === "AbortError"))
          console.warn("[kunuz-al-mihrab] play() rejected", err);
      });
    } else if (state.status === "paused") {
      if (a.src !== url) a.src = url;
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
  const onLoadedMetadata = () => {
    const a = audioRef.current;
    const resume = stateRef.current.resumeAt;
    if (a && resume > 0 && resume < a.duration) a.currentTime = resume;
    setDuration(a?.duration ?? 0);
  };

  const repeatNext: Record<RepeatMode, RepeatMode> = { off: "all", all: "one", one: "off" };
  const repeatLabel = { off: L("player.repeatOff"), all: L("player.repeatAll"), one: L("player.repeatOne") }[
    state.repeat
  ];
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
        onEnded={() => dispatch({ type: "ended" })}
        onError={onError}
        onTimeUpdate={(e) => {
          const at = e.currentTarget.currentTime;
          setTime(at);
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
      {track && (
        <section
          className="player"
          aria-label={L("player.region")}
          data-status={state.status}
          data-expanded={expanded ? "true" : "false"}
        >
          <div
            className="player-progress"
            aria-hidden="true"
            style={{ inlineSize: `${duration > 0 ? Math.min(100, (time / duration) * 100) : 0}%` }}
          />
          {showQueue && (
            <div className="player-panel">
              <label className="panel-row">
                <span>{L("player.sleep")}</span>
                {sleepSelect(false)}
              </label>
              <ol className="player-queue" aria-label={L("player.queue")}>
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
            </div>
          )}
          <div className="player-inner">
            <div className="player-now">
              <a
                className="player-titles player-read"
                href={`/${locale}/quran/${track.surah}`}
                title={L("player.read")}
                onClick={(e) => {
                  // Already on that surah: just bring the ayah being recited into view.
                  if (location.pathname === `/${locale}/quran/${track.surah}`) {
                    e.preventDefault();
                    window.dispatchEvent(new CustomEvent("kunuz:follow-now"));
                  }
                }}
              >
                <strong data-testid="player-title">{track.title}</strong>
                <span>{track.subtitle}</span>
                <span className="player-read-hint" aria-hidden="true">
                  📖 {L("player.read")}
                </span>
              </a>
              <span className="player-mini">
                <button
                  type="button"
                  className="pbtn play"
                  aria-label={playing ? L("player.pause") : L("player.play")}
                  onClick={() => dispatch({ type: playing ? "pause" : "play" })}
                >
                  <Svg d={playing ? ICON.pause : ICON.play} />
                </button>
                <button
                  type="button"
                  className="pbtn"
                  aria-label={L(expanded ? "player.less" : "player.more")}
                  aria-expanded={expanded}
                  onClick={() => (expanded ? collapse() : setExpanded(true))}
                >
                  <Svg
                    d={
                      expanded
                        ? "M7.4 8.6 12 13.2l4.6-4.6L18 10l-6 6-6-6z"
                        : "M7.4 15.4 12 10.8l4.6 4.6L18 14l-6-6-6 6z"
                    }
                  />
                </button>
              </span>
              <span className="player-status" aria-live="polite">
                {statusText}
                {state.status === "error" && (
                  <button type="button" className="link-btn" onClick={() => dispatch({ type: "play" })}>
                    {L("player.retry")}
                  </button>
                )}
              </span>
            </div>
            <div className="player-seek">
              <span>{formatDuration(time)}</span>
              <input
                type="range"
                min={0}
                max={Number.isFinite(duration) && duration > 0 ? duration : 0}
                step={1}
                value={Math.min(time, duration || 0)}
                aria-label={L("player.seek")}
                aria-valuetext={`${formatDuration(time)} / ${formatDuration(duration)}`}
                onChange={(e) => {
                  if (audioRef.current) audioRef.current.currentTime = Number(e.currentTarget.value);
                }}
              />
              <span>{formatDuration(duration)}</span>
            </div>
            <div className="player-controls">
              <div className="group">
                <button
                  type="button"
                  className="pbtn"
                  aria-label={`${L("player.repeat")}: ${repeatLabel}`}
                  title={repeatLabel}
                  aria-pressed={state.repeat !== "off"}
                  data-mode={state.repeat}
                  onClick={() => dispatch({ type: "setRepeat", mode: repeatNext[state.repeat] })}
                >
                  <Svg d={ICON.repeat} />
                  {state.repeat === "one" && <span className="pbadge">1</span>}
                </button>
                <button
                  type="button"
                  className="pbtn"
                  aria-label={L("player.shuffle")}
                  title={L("player.shuffle")}
                  aria-pressed={state.shuffle}
                  onClick={() => dispatch({ type: "toggleShuffle", seed: Date.now() })}
                >
                  <Svg d={ICON.shuffle} />
                </button>
              </div>
              <div className="group main">
                <button
                  type="button"
                  className="pbtn"
                  aria-label={L("player.prev")}
                  title={L("player.prev")}
                  onClick={() => dispatch({ type: "prev" })}
                >
                  <Svg d={ICON.prev} />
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
                  aria-label={L("player.next")}
                  title={L("player.next")}
                  onClick={() => dispatch({ type: "next" })}
                >
                  <Svg d={ICON.next} />
                </button>
              </div>
              <div className="group">
                <button
                  type="button"
                  className="pbtn speed"
                  aria-label={`${L("player.speed")} ${state.speed}×`}
                  title={L("player.speed")}
                  onClick={() =>
                    dispatch({
                      type: "setSpeed",
                      speed:
                        SPEEDS[
                          (SPEEDS.indexOf(state.speed as (typeof SPEEDS)[number]) + 1) % SPEEDS.length
                        ] ?? 1,
                    })
                  }
                >
                  {state.speed}×
                </button>
                {sleepSelect(true)}
                <button
                  type="button"
                  className="pbtn"
                  aria-label={L("player.queue")}
                  title={L("player.queue")}
                  aria-expanded={showQueue}
                  onClick={() => setShowQueue((v) => !v)}
                >
                  <Svg d={ICON.list} />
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
          </div>
        </section>
      )}
    </>
  );
}
