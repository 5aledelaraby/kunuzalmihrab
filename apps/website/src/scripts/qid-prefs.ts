/**
 * The colour theme follows the visitor's Quran.com account (Quran ID, scope "preference"): the
 * theme group of Quran.com's preferences has light and dark as this site does, and auto and sepia, which
 * count as light here. A change on Quran.com is applied here at the next visit; a change here is saved
 * to the account. KEYS.qidPrefs remembers the last value both sides agreed on, so neither side
 * overwrites a newer choice of the other. Only for visitors signed in here.
 */
import { api, can, hint, me } from "../lib/qid";
import { KEYS, read, write } from "../lib/storage";

const THEMES = new Set(["auto", "light", "sepia", "dark"]);
/** Auto and sepia, there or kept on this device from before, are light here: the account is not written for that. */
const ours = (theme: string | null) => (theme === "sepia" || theme === "auto" ? "light" : theme);
interface State {
  user: string;
  theme: string | null;
}

const local = () => ours(read<string | null>(KEYS.theme, null)) ?? "light";
const unwrap = (x: unknown): Record<string, unknown> =>
  ((x && typeof x === "object" && "data" in (x as object) ? (x as { data: unknown }).data : x) ??
    {}) as Record<string, unknown>;

let user: string | null = null;
let busy = false;

async function push(theme: string) {
  if (!user || busy) return;
  try {
    const r = await api("POST", "/v1/preferences", { key: "type", value: theme, group: "theme" });
    if (r.status < 300) write(KEYS.qidPrefs, { user, theme } satisfies State);
  } catch {
    // tried again at the next change or visit
  }
}

async function start() {
  if (!hint() || sessionStorage.getItem("kunuz:qid-prefs")) return;
  const m = await me();
  if (!m.signedIn || !m.user || !can(m, "preference")) return;
  user = m.user;
  sessionStorage.setItem("kunuz:qid-prefs", "1");
  const state = read<State | null>(KEYS.qidPrefs, null);
  const agreed = state?.user === user ? ours(state.theme) : null;
  let remote: string | null;
  try {
    const r = await api<unknown>("GET", "/v1/preferences");
    if (r.status !== 200) return;
    const t = (unwrap(r.data).theme as { type?: unknown } | undefined)?.type;
    remote = typeof t === "string" && THEMES.has(t) ? ours(t) : null;
  } catch {
    return;
  }
  const mine = local();
  if (remote && remote !== agreed && remote !== mine) {
    // Changed on Quran.com since the last agreement: apply it here through the theme buttons.
    busy = true;
    const b = document.querySelector<HTMLButtonElement>(`[data-set-theme="${remote}"]`);
    if (b) b.click();
    else write(KEYS.theme, remote);
    busy = false;
    write(KEYS.qidPrefs, { user, theme: remote } satisfies State);
  } else if (mine !== remote) {
    await push(mine);
  } else if (agreed !== mine) write(KEYS.qidPrefs, { user, theme: mine } satisfies State);
}

window.addEventListener("kunuz:storage", (e) => {
  if ((e as CustomEvent<{ key: string }>).detail?.key === KEYS.theme && user && !busy) void push(local());
});
window.addEventListener("kunuz:qid", () => {
  user = null;
  sessionStorage.removeItem("kunuz:qid-prefs");
});
document.addEventListener("astro:page-load", () => void start());
