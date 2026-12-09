import { ReciterListQuerySchema } from "@mihrab/contracts";
import { Hono } from "hono";
import { CACHE, meta, nextOffset, type AppEnv } from "../context";
import { intParam, parseQuery } from "../validate";

export function reciterRoutes() {
  const r = new Hono<AppEnv>();

  r.get("/reciters", async (c) => {
    const s = c.get("services");
    const q = parseQuery(c, ReciterListQuerySchema);
    const res = await s.reciters.list({
      ...(q.q ? { q: q.q } : {}),
      ...(q.riwayah ? { riwayahId: q.riwayah } : {}),
      limit: q.limit,
      offset: q.offset,
    });
    c.header("cache-control", CACHE.directory);
    return c.json({
      data: {
        total: res.total,
        limit: q.limit,
        offset: q.offset,
        nextOffset: nextOffset(res.total, q.offset, q.limit),
        items: res.items,
      },
      meta: meta(s.config),
    });
  });

  r.get("/reciters/:id", async (c) => {
    const s = c.get("services");
    const id = intParam(c, "id", 1, 1_000_000);
    c.header("cache-control", CACHE.directory);
    return c.json({ data: await s.reciters.get(id), meta: meta(s.config) });
  });

  r.get("/riwayat", async (c) => {
    const s = c.get("services");
    c.header("cache-control", CACHE.directory);
    return c.json({ data: await s.reciters.riwayat(), meta: meta(s.config) });
  });
  return r;
}
