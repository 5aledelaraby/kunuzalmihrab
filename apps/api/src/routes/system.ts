import { Hono } from "hono";
import { CACHE, meta, type AppEnv } from "../context";

export function systemRoutes() {
  const r = new Hono<AppEnv>();

  r.get("/health", async (c) => {
    const s = c.get("services");
    const checks: Record<string, { ok: boolean; detail?: string }> = {};
    try {
      const row = await s.db.prepare("SELECT COUNT(*) AS n FROM ayahs").first<{ n: number }>();
      checks.database = { ok: true, detail: `${row?.n ?? 0} verses` };
      checks.quranData = {
        ok: row?.n === 6236,
        detail: row?.n === 6236 ? "complete" : "incomplete or not seeded",
      };
    } catch (err) {
      console.error(
        JSON.stringify({
          level: "error",
          requestId: c.get("requestId"),
          check: "database",
          error: String(err),
        }),
      );
      checks.database = { ok: false, detail: "query failed" };
    }
    const ok = Object.values(checks).every((x) => x.ok);
    c.header("cache-control", CACHE.none);
    return c.json(
      {
        status: ok ? "ok" : "degraded",
        version: s.config.version,
        environment: s.config.environment,
        checks,
      },
      ok ? 200 : 503,
    );
  });

  /** Data freshness: when each dataset was generated and imported, and who approved it. */
  r.get("/datasets", async (c) => {
    const s = c.get("services");
    const { results } = await s.db
      .prepare(
        `SELECT dataset, generated_at AS generatedAt, imported_at AS importedAt, records, status, source_id AS sourceId, approved_by AS approvedBy
         FROM import_runs WHERE id IN (SELECT MAX(id) FROM import_runs WHERE status = 'applied' GROUP BY dataset) ORDER BY dataset`,
      )
      .all();
    c.header("cache-control", CACHE.directory);
    return c.json({ data: results, meta: meta(s.config) });
  });

  r.get("/sources", async (c) => {
    const s = c.get("services");
    const { results } = await s.db
      .prepare(
        `SELECT id, kind, title, title_ar AS titleAr, url, retrieved_at AS retrievedAt, license_status AS licenseStatus, license_note AS licenseNote
         FROM sources ORDER BY id`,
      )
      .all();
    c.header("cache-control", CACHE.directory);
    return c.json({ data: results, meta: meta(s.config) });
  });
  return r;
}
