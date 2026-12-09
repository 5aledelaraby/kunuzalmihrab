import { EntityIdQuerySchema, PathsQuerySchema, RelationsQuerySchema } from "@mihrab/contracts";
import { parseEntityId } from "@mihrab/knowledge-core";
import { Hono } from "hono";
import { CACHE, meta, nextOffset, type AppEnv } from "../context";
import { ValidationError } from "../errors";
import { parseQuery } from "../validate";

const checkId = (id: string, field: string) => {
  const r = parseEntityId(id);
  if (!r.ok) throw new ValidationError([{ path: `query.${field}`, message: r.error }]);
};

/**
 * Knowledge core API: entity identity with references, typed relations (stored and
 * structural, each with its basis) and knowledge paths. Ids go in query parameters
 * because they contain ":" and "/" (e.g. ?id=ayah:2:255).
 */
export function knowledgeRoutes() {
  const r = new Hono<AppEnv>();

  r.get("/entity", async (c) => {
    const s = c.get("services");
    const { id } = parseQuery(c, EntityIdQuerySchema);
    checkId(id, "id");
    c.header("cache-control", CACHE.directory);
    return c.json({ data: await s.knowledge.getEntity(id), meta: meta(s.config) });
  });

  r.get("/relations", async (c) => {
    const s = c.get("services");
    const q = parseQuery(c, RelationsQuerySchema);
    checkId(q.id, "id");
    const res = await s.knowledge.relations(q.id, {
      direction: q.direction,
      limit: q.limit,
      offset: q.offset,
      ...(q.predicate ? { predicate: q.predicate } : {}),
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

  r.get("/paths", async (c) => {
    const s = c.get("services");
    const q = parseQuery(c, PathsQuerySchema);
    checkId(q.from, "from");
    checkId(q.to, "to");
    const paths = await s.knowledge.paths(q.from, q.to, q.maxDepth);
    c.header("cache-control", CACHE.directory);
    return c.json({ data: paths, meta: meta(s.config) });
  });
  return r;
}
