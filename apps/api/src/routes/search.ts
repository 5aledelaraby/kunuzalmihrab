import { SearchQuerySchema, SuggestQuerySchema } from "@mihrab/contracts";
import { recordSearch, suggestNames } from "@mihrab/database";
import { Hono } from "hono";
import { CACHE, meta, nextOffset, type AppEnv } from "../context";
import { parseQuery } from "../validate";

export function searchRoutes() {
  const r = new Hono<AppEnv>();
  r.get("/", async (c) => {
    const s = c.get("services");
    const q = parseQuery(c, SearchQuerySchema);
    const res = await s.search.search({
      q: q.q,
      scope: "quran",
      mode: q.mode,
      limit: q.limit,
      offset: q.offset,
      ...(q.surah ? { surah: q.surah } : {}),
      sort: q.sort,
      facets: q.facets,
    });
    // Anonymous, aggregated statistics; never blocks or fails the response.
    const stat = recordSearch(s.db, "quran", q.q, res.total === 0).catch((err: unknown) =>
      console.error(
        JSON.stringify({
          level: "error",
          requestId: c.get("requestId"),
          event: "search_stats_failed",
          error: String(err),
        }),
      ),
    );
    try {
      c.executionCtx.waitUntil(stat);
    } catch {
      await stat; // no execution context outside the Workers runtime (tests)
    }
    c.header("cache-control", CACHE.search);
    return c.json({
      data: {
        q: q.q,
        mode: q.mode,
        total: res.total,
        limit: q.limit,
        offset: q.offset,
        tookMs: res.tookMs,
        provider: s.search.name,
        hits: res.hits,
        nextOffset: nextOffset(res.total, q.offset, q.limit),
        ...(res.facets ? { facets: res.facets } : {}),
      },
      meta: meta(s.config),
    });
  });
  r.get("/suggest", async (c) => {
    const s = c.get("services");
    const q = parseQuery(c, SuggestQuerySchema);
    const kinds = q.kinds ? q.kinds.split(",") : undefined;
    c.header("cache-control", CACHE.search);
    return c.json({
      data: await suggestNames(s.db, q.q, {
        limit: q.limit,
        allowUnverified: s.config.allowUnverified,
        ...(kinds ? { kinds } : {}),
      }),
      meta: meta(s.config),
    });
  });
  return r;
}
