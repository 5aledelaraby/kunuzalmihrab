/**
 * Sync with Quran.com for visitors signed in with Quran ID (lib/qid.ts, apps/api/src/quran-id.ts).
 * Nothing happens for anyone else: no request is made unless this device has signed in.
 *
 * Offline first: every change is kept here first (the site works as before), queued, and sent
 * when there is a connection.
 * - Bookmarks and the reading place: Quran Foundation's Sync API. Pull what changed since the
 *   last cursor, apply it here, then push the queued changes; a stale cursor (409) pulls again.
 * - Khatma: a Quran pages goal on Quran.com; each finished day's pages count as an active day.
 * - Reading on Quran pages and reciting on the memorization page (own profile only): active days,
 *   which keep the streak on Quran.com.
 */
import { whenAudioIdle } from "../lib/audio-busy";
import { api, hint, me, SignedOut, today } from "../lib/qid";
import { KEYS, read, write, type Bookmark } from "../lib/storage";

const MUSHAF = 1;
const PULL_LIMIT = 100;

interface Mutation {
  type: "CREATE" | "UPDATE" | "DELETE";
  resource: "BOOKMARK" | "READING_SESSION";
  resourceId?: string;
  data?: Record<string, unknown>;
}
interface Queued extends Mutation {
  /** The bookmark's "s:a", here only. */
  k?: string;
}
interface Direct {
  method: "POST" | "PUT" | "DELETE";
  path: string;
  body?: unknown;
  /** Keep the answer's id as the khatma goal. */
  goal?: boolean;
}
interface State {
  user: string;
  cursor: number | null;
  /** Bookmark "s:a" → its id on Quran.com. */
  bm: Record<string, string>;
  /** The bookmarks this device had at the last check (to see which were removed). */
  known: string[];
  outbox: Queued[];
  direct: Direct[];
  readingId: string | null;
  readAt: number;
  goalId: string | null;
  khatmaSig: string | null;
  khatmaDone: number[];
}
interface KhatmaPlan {
  days: number;
  start: string;
  done: number[];
}
interface PulledMutation extends Mutation {
  timestamp?: number;
}

const fresh = (user: string): State => ({
  user,
  cursor: null,
  bm: {},
  known: [],
  outbox: [],
  direct: [],
  readingId: null,
  readAt: 0,
  goalId: null,
  khatmaSig: null,
  khatmaDone: [],
});

let st: State | null = null;
let applying = false;
const save = () => st && write(KEYS.qidSync, st);
const localBookmarks = () => read<Bookmark[]>(KEYS.bookmarks, []);
const splitKey = (k: string) => k.split(":").map(Number) as [number, number];
const pendingCreate = (k: string) =>
  st!.outbox.some((m) => m.resource === "BOOKMARK" && m.type === "CREATE" && m.k === k);
const pendingDelete = (k: string) =>
  st!.outbox.some((m) => m.resource === "BOOKMARK" && m.type === "DELETE" && m.k === k);

// ---------- local changes → queue ----------

function onBookmarks() {
  if (!st || applying) return;
  const local = new Set(localBookmarks().map((b) => b.key));
  for (const k of st.known) {
    if (local.has(k)) continue;
    // Removed here.
    const i = st.outbox.findIndex((m) => m.resource === "BOOKMARK" && m.type === "CREATE" && m.k === k);
    if (i >= 0) st.outbox.splice(i, 1);
    else if (st.bm[k]) st.outbox.push({ type: "DELETE", resource: "BOOKMARK", resourceId: st.bm[k], k });
    delete st.bm[k];
  }
  reconcile(local);
  st.known = [...local];
  save();
  schedule(3000);
}

/** Every bookmark here that Quran.com lacks, and that is not on its way, is queued. */
function reconcile(local: Set<string>) {
  for (const k of local) {
    if (st!.bm[k] || pendingCreate(k)) continue;
    const di = st!.outbox.findIndex((m) => m.resource === "BOOKMARK" && m.type === "DELETE" && m.k === k);
    if (di >= 0) {
      // Removed and added back before it was sent: nothing to do.
      st!.bm[k] = st!.outbox[di]!.resourceId!;
      st!.outbox.splice(di, 1);
      continue;
    }
    const [s, a] = splitKey(k);
    if (!s || !a) continue;
    st!.outbox.push({
      type: "CREATE",
      resource: "BOOKMARK",
      data: { type: "ayah", key: s, verseNumber: a, isReading: false, mushaf: MUSHAF, mushafId: MUSHAF },
      k,
    });
  }
}

function onLastRead() {
  if (!st || applying) return;
  const lr = read<{ key: string; at: number } | null>(KEYS.lastRead, null);
  if (!lr || lr.at <= st.readAt) return;
  const [s, a] = splitKey(lr.key);
  if (!s || !a) return;
  st.outbox = st.outbox.filter((m) => m.resource !== "READING_SESSION");
  st.outbox.push({
    type: st.readingId ? "UPDATE" : "CREATE",
    resource: "READING_SESSION",
    ...(st.readingId ? { resourceId: st.readingId } : {}),
    data: { chapterNumber: s, verseNumber: a },
  });
  st.readAt = lr.at;
  save();
  schedule(20000);
}

let pageRanges: Promise<[string, string][]> | null = null;
const ranges = () =>
  (pageRanges ??= fetch("/data/page-ranges.json")
    .then((r) => r.json() as Promise<[string, string][]>)
    .catch(() => {
      pageRanges = null;
      return [];
    }));

async function onKhatma() {
  if (!st || applying) return;
  const pl = read<KhatmaPlan | null>(KEYS.khatma, null);
  const sig = pl ? `${pl.days}|${pl.start}` : null;
  if (sig !== st.khatmaSig) {
    if (st.goalId) st.direct.push({ method: "DELETE", path: `/v1/goals/${st.goalId}` });
    st.goalId = null;
    if (pl)
      st.direct.push({
        method: "POST",
        path: `/v1/goals?mushafId=${MUSHAF}`,
        body: {
          type: "QURAN_PAGES",
          amount: Math.max(1, Math.ceil(604 / pl.days)),
          duration: pl.days,
          category: "QURAN",
        },
        goal: true,
      });
    st.khatmaSig = sig;
    st.khatmaDone = pl?.done ?? [];
  } else if (pl) {
    const added = pl.done.filter((i) => !st!.khatmaDone.includes(i));
    st.khatmaDone = [...pl.done];
    if (added.length) {
      const pages = await ranges();
      for (const i of added) {
        const from = Math.floor((i * 604) / pl.days) + 1;
        const to = Math.floor(((i + 1) * 604) / pl.days);
        const first = pages[from - 1]?.[0];
        const last = pages[to - 1]?.[1];
        // About a minute a page, as Quran.com counts reading time.
        if (first && last) activity((to - from + 1) * 60, [`${first}-${last}`]);
      }
    }
  }
  save();
  schedule(3000);
}

/** Time spent with the Quran (seconds) and what was read or recited ("2:1-2:7"). */
function activity(seconds: number, rangeList: string[]) {
  if (!st || seconds < 1 || rangeList.length === 0) return;
  st.direct.push({
    method: "POST",
    path: "/v1/activity-days",
    body: { type: "QURAN", seconds: Math.round(seconds), ranges: rangeList, mushafId: MUSHAF, date: today() },
  });
  save();
}

// ---------- sending ----------

let timer = 0;
let waiting = false;
/** Sends the queued changes after `ms`; while the recitation plays, only once it stops. */
function schedule(ms: number) {
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    if (waiting) return;
    waiting = true;
    whenAudioIdle(() => {
      waiting = false;
      void flush();
    });
  }, ms);
}

/** Server changes since the cursor, applied here. */
async function pull() {
  const since = st!.cursor ?? 0;
  const all: PulledMutation[] = [];
  let lastAt: number | null = null;
  for (let page = 1; page < 200; page++) {
    const q = new URLSearchParams({
      mutationsSince: String(since),
      resources: "BOOKMARK,READING_SESSION",
      limit: String(PULL_LIMIT),
      page: String(page),
    });
    if (page > 1 && lastAt !== null) q.set("lastMutationAt", String(lastAt));
    const r = await api<{
      data?: { mutations?: PulledMutation[]; hasMore?: boolean; lastMutationAt?: number };
    }>("GET", `/v1/sync?${q}`);
    if (r.status !== 200 || !r.data.data) throw new Error(`pull ${r.status}`);
    all.push(...(r.data.data.mutations ?? []));
    lastAt = r.data.data.lastMutationAt ?? lastAt;
    if (!r.data.data.hasMore) break;
  }
  apply(all);
  if (lastAt !== null) st!.cursor = lastAt;
}

function apply(muts: PulledMutation[]) {
  const s = st!;
  const list = localBookmarks();
  const local = new Map(list.map((b) => [b.key, b]));
  const byId = new Map(Object.entries(s.bm).map(([k, id]) => [id, k]));
  let lastRead: { key: string; at: number } | null = null;
  for (const m of muts) {
    const d = (m.data ?? {}) as Record<string, unknown>;
    if (m.resource === "BOOKMARK") {
      if (m.type === "DELETE") {
        const k = m.resourceId ? byId.get(m.resourceId) : undefined;
        if (!k) continue;
        delete s.bm[k];
        byId.delete(m.resourceId!);
        if (!pendingCreate(k)) local.delete(k);
        continue;
      }
      if (
        d.type !== "ayah" ||
        typeof d.key !== "number" ||
        typeof d.verseNumber !== "number" ||
        !m.resourceId
      )
        continue;
      const k = `${d.key}:${d.verseNumber}`;
      s.bm[k] = m.resourceId;
      byId.set(m.resourceId, k);
      // A local CREATE for the same ayah is no longer needed.
      s.outbox = s.outbox.filter((x) => !(x.resource === "BOOKMARK" && x.type === "CREATE" && x.k === k));
      if (!local.has(k) && !pendingDelete(k)) local.set(k, { key: k, at: m.timestamp ?? Date.now() });
    } else if (m.resource === "READING_SESSION" && m.type !== "DELETE") {
      if (m.resourceId) s.readingId = m.resourceId;
      const ts = m.timestamp ?? 0;
      if (typeof d.chapterNumber === "number" && typeof d.verseNumber === "number" && ts > s.readAt)
        lastRead = { key: `${d.chapterNumber}:${d.verseNumber}`, at: ts };
    }
  }
  applying = true;
  try {
    const next = [...local.values()];
    if (next.length !== list.length || next.some((b, i) => b.key !== list[i]?.key))
      write(KEYS.bookmarks, next);
    if (lastRead) {
      const mine = read<{ at: number } | null>(KEYS.lastRead, null);
      if (!mine || lastRead.at > mine.at) {
        const [c, v] = splitKey(lastRead.key);
        const lang = document.documentElement.lang || "ar";
        write(KEYS.lastRead, { key: lastRead.key, url: `/${lang}/quran/${c}#v${c}-${v}`, at: lastRead.at });
      }
      s.readAt = Math.max(s.readAt, lastRead.at);
    }
  } finally {
    applying = false;
  }
  s.known = [...local.keys()];
  reconcile(new Set(s.known));
}

interface SyncError {
  details?: { error?: { details?: { mutationIndex?: number }; code?: string }; mutationIndex?: number };
  error?: { details?: { mutationIndex?: number }; code?: string };
  type?: string;
  message?: string;
}
const mutationIndex = (e: SyncError): number | undefined =>
  e.details?.error?.details?.mutationIndex ?? e.details?.mutationIndex ?? e.error?.details?.mutationIndex;

/** Queued bookmark and reading changes, sent as one batch. */
async function push() {
  const s = st!;
  const drop = (sent: Queued[]) => (s.outbox = s.outbox.filter((m) => !sent.includes(m)));
  for (let tries = 0; tries < 4 && s.outbox.length; tries++) {
    const batch = s.outbox.slice(0, 50);
    const r = await api<
      {
        data?: { mutations?: { resourceId?: string }[]; lastMutationAt?: number };
      } & SyncError
    >("POST", `/v1/sync?lastMutationAt=${s.cursor ?? 0}`, {
      mutations: batch.map(({ k: _k, ...m }) => m),
    });
    if (r.status === 200 && r.data.data) {
      drop(batch);
      // The visitor may have saved or removed an ayah while the batch was on its way.
      const here = new Set(localBookmarks().map((b) => b.key));
      let savedAgain = false;
      batch.forEach((m, i) => {
        const id = r.data.data!.mutations?.[i]?.resourceId;
        if (m.resource === "READING_SESSION" && id) s.readingId = id;
        if (m.resource !== "BOOKMARK" || !m.k) return;
        if (m.type === "CREATE" && id) {
          if (here.has(m.k)) s.bm[m.k] = id;
          else s.outbox.push({ type: "DELETE", resource: "BOOKMARK", resourceId: id, k: m.k });
        }
        if (m.type === "DELETE" && s.bm[m.k] === m.resourceId) {
          delete s.bm[m.k];
          savedAgain ||= here.has(m.k);
        }
      });
      if (savedAgain) reconcile(here);
      if (r.data.data.lastMutationAt) s.cursor = r.data.data.lastMutationAt;
      continue;
    }
    const idx = mutationIndex(r.data);
    if (r.status === 409 && idx === undefined) {
      await pull(); // out of sync: take the server's changes first, then send again
      continue;
    }
    if ((r.status === 404 || r.status === 409 || r.status === 422 || r.status === 400) && idx !== undefined) {
      const bad = batch[idx];
      drop(bad ? [bad] : batch);
      if (bad?.resource === "READING_SESSION" && r.status === 404) {
        s.readingId = null;
        s.readAt = 0;
        onLastRead();
      }
      if (r.status === 409) await pull(); // already there (made on another device)
      continue;
    }
    if (r.status >= 400 && r.status < 500 && r.status !== 429) {
      console.warn("[kunuz-al-mihrab] Quran.com sync refused the batch", r.status, r.data.message);
      drop(batch);
      continue;
    }
    break; // the server is busy or down: try later
  }
}

async function sendDirect() {
  const s = st!;
  while (s.direct.length) {
    const d = s.direct[0]!;
    const r = await api<{ data?: { id?: string } }>(d.method, d.path, d.body);
    if (r.status >= 500 || r.status === 429) break;
    if (r.status < 300 && d.goal && r.data.data?.id) s.goalId = r.data.data.id;
    if (r.status >= 300) console.warn("[kunuz-al-mihrab] Quran.com refused", d.method, d.path, r.status);
    s.direct.shift();
    save();
  }
}

let running: Promise<void> | null = null;
let again = false;
function flush(): Promise<void> {
  if (!st || !navigator.onLine) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await pull();
        await push();
        await sendDirect();
        save();
      } while (again);
    } catch (err) {
      if (err instanceof SignedOut) st = null;
      else console.warn("[kunuz-al-mihrab] Quran.com sync will retry", err);
    } finally {
      running = null;
    }
  })();
  return running;
}

// ---------- reading on Quran pages ----------

/** Seconds read and the ayahs seen on a reading page, sent as an active day. */
const tracker = (() => {
  let io: IntersectionObserver | null = null;
  const inView = new Set<string>();
  const seen = new Map<string, number>();
  let seconds = 0;
  let lastInput = Date.now();
  let lastAudio = 0;
  let tick = 0;

  const compress = (keys: string[]): string[] => {
    const sorted = keys
      .map(splitKey)
      .filter(([s, a]) => s && a)
      .sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    const out: string[] = [];
    let start: [number, number] | null = null;
    let prev: [number, number] | null = null;
    for (const k of sorted) {
      if (start && prev && k[0] === prev[0] && k[1] === prev[1] + 1) prev = k;
      else {
        if (start && prev) out.push(`${start[0]}:${start[1]}-${prev[0]}:${prev[1]}`);
        start = prev = k;
      }
    }
    if (start && prev) out.push(`${start[0]}:${start[1]}-${prev[0]}:${prev[1]}`);
    return out;
  };

  function report(keepalive = false) {
    const keys = [...seen].filter(([, n]) => n >= 2).map(([k]) => k);
    if (seconds >= 30 && keys.length && st) {
      activity(seconds, compress(keys));
      if (keepalive) {
        // Leaving the page: send now, the page may not come back.
        const d = st.direct.pop();
        if (d)
          void api(d.method, d.path, d.body, { keepalive: true }).catch(() => (st?.direct.push(d), save()));
      } else schedule(2000);
    }
    seconds = 0;
    seen.clear();
  }

  function start() {
    stop();
    const els = document.querySelectorAll<HTMLElement>("[data-verse], .mw[data-key]");
    if (!els.length || !/\/quran\//.test(location.pathname)) return;
    io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const el = e.target as HTMLElement;
          const k = el.dataset.verse ?? el.dataset.key;
          if (!k) continue;
          if (e.isIntersecting) inView.add(k);
          else inView.delete(k);
        }
      },
      { threshold: 0.5 },
    );
    els.forEach((el) => io!.observe(el));
    tick = window.setInterval(() => {
      const active = Date.now() - lastInput < 120_000 || Date.now() - lastAudio < 5_000;
      if (document.visibilityState !== "visible" || !active) return;
      seconds += 1;
      for (const k of inView) seen.set(k, (seen.get(k) ?? 0) + 1);
      if (seconds >= 180) report();
    }, 1000);
  }
  function stop() {
    io?.disconnect();
    io = null;
    inView.clear();
    window.clearInterval(tick);
  }
  for (const ev of ["scroll", "pointerdown", "keydown", "touchstart"])
    addEventListener(ev, () => (lastInput = Date.now()), { passive: true });
  addEventListener("kunuz:audio-time", () => (lastAudio = Date.now()));
  addEventListener("visibilitychange", () => document.visibilityState === "hidden" && report(true));
  addEventListener("pagehide", () => report(true));
  document.addEventListener("astro:before-swap", () => (report(), stop()));
  return { start, stop };
})();

// ---------- start ----------

async function begin() {
  const params = new URLSearchParams(location.search);
  const flag = params.get("qid");
  if (flag) {
    params.delete("qid");
    const q = params.toString();
    history.replaceState(history.state, "", location.pathname + (q ? `?${q}` : "") + location.hash);
    try {
      sessionStorage.setItem("kunuz:qid-flag", flag);
    } catch {
      // the message is only shown if the account row is already listening
    }
    window.dispatchEvent(new CustomEvent("kunuz:qid-flag", { detail: flag }));
  }
  if (!hint() && flag !== "in") return;
  const m = await me();
  if (!m.signedIn || !m.user) return;
  const saved = read<State | null>(KEYS.qidSync, null);
  st = saved && saved.user === m.user ? { ...fresh(m.user), ...saved } : fresh(m.user);
  save();
  void onKhatma();
  onLastRead();
  await flush();
  tracker.start();
}

addEventListener("kunuz:storage", (e) => {
  const key = (e as CustomEvent<{ key: string }>).detail?.key;
  if (key === KEYS.bookmarks) onBookmarks();
  else if (key === KEYS.lastRead) onLastRead();
  else if (key === KEYS.khatma) void onKhatma();
});
/** From the memorization page (own profile): seconds recited and the ayahs ("2:1", "2:7"). */
addEventListener("kunuz:quran-activity", (e) => {
  const d = (e as CustomEvent<{ seconds?: number; keys?: [string, string] }>).detail;
  if (d?.seconds && d.keys) {
    activity(d.seconds, [`${d.keys[0]}-${d.keys[1]}`]);
    schedule(2000);
  }
});
addEventListener("online", () => void flush());
addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && st) schedule(1000);
});
addEventListener("kunuz:qid", (e) => {
  if (!(e as CustomEvent<{ signedIn: boolean }>).detail.signedIn) {
    st = null;
    tracker.stop();
  }
});
document.addEventListener("astro:page-load", () => {
  if (st) tracker.start();
});

void begin();
