/**
 * The site's own Quran Foundation tokens (client credentials), one for each service, each valid
 * for about an hour. Quran Foundation asked (2026-12-15) for one request per token, reused until
 * shortly before it expires, and no quick retries:
 *   1. each copy of the Worker keeps the token in memory, with one request at a time;
 *   2. a copy without it asks one holder for the whole site (a second instance of the NotifyHub
 *      Durable Object, src/notify-hub-do.ts), the only place that asks Quran Foundation;
 *   3. only if the holder cannot be reached: the token saved in KV, or a new one.
 */
export type Service = "content" | "search" | "qiraat" | "reflect";

/** A token, or (token null) a failed request that must not be repeated before `until`. */
export interface Entry {
  token: string | null;
  until: number;
}
export interface TokenEnv {
  QF_CLIENT_ID?: string;
  QF_CLIENT_SECRET?: string;
  /** The site watch's KV namespace (keys "qf-token:…"), used when the holder cannot be reached. */
  WATCH?: KVNamespace;
  NOTIFY_HUB?: DurableObjectNamespace;
}
export interface TokenStore {
  get(service: Service): Promise<Entry | null | undefined>;
  put(service: Service, entry: Entry): Promise<unknown>;
}
export interface TokenAsk {
  service: Service;
  /** A token the API has just refused. */
  refused?: string | undefined;
}

const AUTH = "https://oauth2.quran.foundation/oauth2/token";
/** The read scopes a new server app holds by default (Quran Foundation docs, Dec 2026). */
const SCOPES = [
  "content.quran.read",
  "content.translations.read",
  "content.tafsirs.read",
  "content.audio.read",
  "content.metadata.read",
  "content.hadith.read",
  "content.answers.read",
  "content.reflections.read",
].join(" ");
/** The scopes asked for each service, in order (the first one the account accepts is kept). */
const SERVICE_SCOPES: Record<Service, string[]> = {
  content: [SCOPES],
  search: ["search"],
  qiraat: ["qiraat.read", "qiraat"],
  reflect: ["post.read", "content.reflections.read"],
};

/** A network error, 429 or 5xx: try again soon. A refusal (bad scope or credentials): wait longer. */
const RETRY_SOON_MS = 60_000;
const RETRY_REFUSED_MS = 15 * 60_000;
const AUTH_TIMEOUT_MS = 8_000;
/** Longer than the holder can need (two scopes, one after the other). */
const HOLDER_TIMEOUT_MS = 20_000;
const HOLDER = "qf-token";

/** Tokens in memory, with one load at a time for each service. */
export class TokenCache {
  private saved = new Map<Service, Entry>();
  private pending = new Map<Service, Promise<Entry>>();

  get(service: Service, load: () => Promise<Entry>, keep: (job: Promise<unknown>) => void): Promise<Entry> {
    const saved = this.saved.get(service);
    if (saved && saved.until > Date.now()) return Promise.resolve(saved);
    let job = this.pending.get(service);
    if (!job) {
      job = load()
        .then((entry) => {
          this.saved.set(service, entry);
          return entry;
        })
        .finally(() => this.pending.delete(service));
      this.pending.set(service, job);
      // Finishes even when the visitor who started it leaves, so it is never cancelled half way.
      keep(job);
    }
    return job;
  }
  /** Drops the token if it is still the one given; true when it was. */
  drop(service: Service, token: string): boolean {
    if (this.saved.get(service)?.token !== token) return false;
    this.saved.delete(service);
    return true;
  }
  clear(): void {
    this.saved.clear();
    this.pending.clear();
  }
}

async function requestToken(env: TokenEnv, service: Service): Promise<Entry> {
  let refused = true;
  let retryAfter = 0;
  for (const scope of SERVICE_SCOPES[service]) {
    const res = await fetch(AUTH, {
      method: "POST",
      headers: {
        authorization: `Basic ${btoa(`${env.QF_CLIENT_ID}:${env.QF_CLIENT_SECRET}`)}`,
        "content-type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ grant_type: "client_credentials", scope }),
      signal: AbortSignal.timeout(AUTH_TIMEOUT_MS),
    }).catch(() => null);
    const body = res?.ok
      ? ((await res.json().catch(() => null)) as { access_token?: string; expires_in?: number } | null)
      : null;
    if (body?.access_token)
      return {
        token: body.access_token,
        until: Date.now() + Math.max(60, (body.expires_in ?? 3600) - 120) * 1000,
      };
    console.error(
      JSON.stringify({ level: "error", route: "qf", service, error: `token HTTP ${res?.status ?? 0}` }),
    );
    // Only a refused scope is worth trying the next one; an outage or a limit is not.
    if (!res || res.ok || res.status === 429 || res.status >= 500) {
      refused = false;
      retryAfter = (Number(res?.headers.get("retry-after")) || 0) * 1000;
      break;
    }
  }
  return {
    token: null,
    until: Date.now() + (refused ? RETRY_REFUSED_MS : Math.max(RETRY_SOON_MS, retryAfter)),
  };
}

/** The saved token, or a new one (saved for the others). */
async function savedOrNew(env: TokenEnv, store: TokenStore, { service, refused }: TokenAsk): Promise<Entry> {
  let entry = await store.get(service).catch(() => null);
  if (entry && entry.until > Date.now()) {
    if (!refused || entry.token !== refused) return entry;
    // Wait a little before asking again, so refused calls cannot become a stream of token requests.
    entry = { token: null, until: Date.now() + RETRY_SOON_MS };
  } else entry = await requestToken(env, service);
  await store.put(service, entry).catch(() => undefined);
  return entry;
}

/** One place that hands out tokens: the holder (its own storage), or a Worker copy (KV). */
export function handOut(
  env: TokenEnv,
  cache: TokenCache,
  store: TokenStore,
  ask: TokenAsk,
  keep: (job: Promise<unknown>) => void,
): Promise<Entry> {
  if (ask.refused) cache.drop(ask.service, ask.refused);
  return cache.get(ask.service, () => savedOrNew(env, store, ask), keep);
}

const kvStore = (env: TokenEnv): TokenStore => ({
  get: async (service) => env.WATCH?.get<Entry>(`qf-token:${service}`, "json"),
  put: async (service, entry) =>
    env.WATCH?.put(`qf-token:${service}`, JSON.stringify(entry), {
      expirationTtl: Math.max(60, Math.ceil((entry.until - Date.now()) / 1000)),
    }),
});

async function fromHolder(env: TokenEnv, ask: TokenAsk): Promise<Entry> {
  if (env.NOTIFY_HUB) {
    try {
      const holder = env.NOTIFY_HUB.get(env.NOTIFY_HUB.idFromName(HOLDER));
      const res = await holder.fetch("https://qf-token/token", {
        method: "POST",
        body: JSON.stringify(ask),
        signal: AbortSignal.timeout(HOLDER_TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as Entry;
    } catch (err) {
      console.error(JSON.stringify({ level: "error", route: "qf", error: `token holder: ${String(err)}` }));
    }
  }
  return savedOrNew(env, kvStore(env), ask);
}

/** This copy of the Worker. */
const local = new TokenCache();
/** For tests. */
export const resetQfTokens = () => local.clear();

export async function appToken(
  env: TokenEnv,
  ctx: ExecutionContext,
  service: Service,
): Promise<string | null> {
  if (!env.QF_CLIENT_ID || !env.QF_CLIENT_SECRET) return null;
  const entry = await local.get(
    service,
    () => fromHolder(env, { service }),
    (job) => ctx.waitUntil(job),
  );
  return entry.token;
}

/** The API refused the token: drop it, unless a newer one has already replaced it. */
export function refuseToken(env: TokenEnv, ctx: ExecutionContext, service: Service, used: string): void {
  if (!local.drop(service, used)) return;
  ctx.waitUntil(
    local.get(
      service,
      () => fromHolder(env, { service, refused: used }),
      (job) => ctx.waitUntil(job),
    ),
  );
}
