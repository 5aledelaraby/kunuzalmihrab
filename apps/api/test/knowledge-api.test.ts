import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_RECITERS_DIR, loadRecitersDataset } from "@mihrab/audio/node";
import {
  DatasetsResponse,
  EntityResponse,
  PathsResponse,
  ProblemSchema,
  RelationsResponse,
  SearchResponse,
  SuggestResponse,
} from "@mihrab/contracts";
import { buildFullSeed, createMigratedDatabase, execStatements } from "@mihrab/database/node";
import { DEFAULT_QURAN_DIR, loadQuranDataset, sha256 } from "@mihrab/quran/node";
import { Hono } from "hono";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { authenticate, requirePermission, type AuthzEnv, type Principal } from "../src/authz";
import { parseConfig } from "../src/config";
import { ROUTES } from "../src/openapi";

let app: ReturnType<typeof createApp>;
let db: ReturnType<typeof createMigratedDatabase>;
beforeAll(() => {
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  const q = loadQuranDataset();
  const r = loadRecitersDataset();
  db = createMigratedDatabase();
  execStatements(
    db.raw,
    buildFullSeed({
      quran: { ...q, manifestSha: sha256(readFileSync(join(DEFAULT_QURAN_DIR, "manifest.json"))) },
      reciters: {
        sources: r.manifest.sources,
        manifestSha: sha256(readFileSync(join(DEFAULT_RECITERS_DIR, "manifest.json"))),
        generatedAt: r.manifest.generatedAt,
        reciters: r.reciters,
        riwayat: r.riwayat,
        moshafTypes: r.moshafTypes,
      },
    }),
  );
  app = createApp({
    db,
    config: parseConfig({ ENVIRONMENT: "development", ALLOW_UNVERIFIED_LICENSES: "true" }),
  });
});
const get = async (path: string) => {
  const res = await app.request(path);
  return { res, body: (await res.json()) as unknown };
};

describe("knowledge API", () => {
  it("returns an entity with references", async () => {
    const e = EntityResponse.parse((await get("/v1/knowledge/entity?id=quran-edition:uthmani@1")).body);
    expect(e.data.references[0]).toMatchObject({ role: "primary", sourceId: "quran-com-api-v4" });
  });

  it("lists relations with basis and pagination", async () => {
    const r = RelationsResponse.parse(
      (await get("/v1/knowledge/relations?id=surah:2&direction=in&limit=10")).body,
    );
    expect(r.data.total).toBe(286);
    expect(r.data.nextOffset).toBe(10);
    expect(r.data.items[0]).toMatchObject({
      predicate: "part_of",
      basis: "structural",
      basisDetail: "derived from dataset structure",
    });
  });

  it("finds paths", async () => {
    const p = PathsResponse.parse((await get("/v1/knowledge/paths?from=ayah:1:1&to=ayah:1:7")).body);
    expect(p.data[0]?.nodes).toEqual(["ayah:1:1", "surah:1", "ayah:1:7"]);
  });

  it("rejects malformed and unknown ids", async () => {
    const bad = await get("/v1/knowledge/entity?id=verse:1:1");
    expect(bad.res.status).toBe(400);
    ProblemSchema.parse(bad.body);
    expect((await get("/v1/knowledge/entity?id=ayah:1:99")).res.status).toBe(404);
  });
});

describe("search platform API", () => {
  it("suggests with typo tolerance", async () => {
    const s = SuggestResponse.parse((await get("/v1/search/suggest?q=albaqara&kinds=surah")).body);
    expect(s.data[0]?.entityId).toBe("surah:2");
  });

  it("returns facets, mushaf sort and next page offset; records anonymous stats", async () => {
    const r = SearchResponse.parse(
      (
        await get(
          `/v1/search?q=${encodeURIComponent("الرحمن الرحيم")}&mode=phrase&sort=mushaf&facets=true&limit=2`,
        )
      ).body,
    );
    expect(r.data.hits.map((h) => h.id)).toEqual(["1:1", "1:3"]);
    expect(r.data.nextOffset).toBe(2);
    expect(r.data.facets?.surah[0]?.count).toBeGreaterThan(0);
    expect(db.raw.prepare("SELECT COUNT(*) AS n FROM search_stats").get()).toEqual({ n: 1 });
  });
});

describe("governance endpoints", () => {
  it("reports data freshness per dataset", async () => {
    const d = DatasetsResponse.parse((await get("/v1/datasets")).body);
    expect(d.data.map((x) => x.dataset)).toEqual(["quran", "reciters"]);
  });

  it("publishes an OpenAPI document covering every served route", async () => {
    const doc = (await get("/v1/openapi.json")).body as { openapi: string; paths: Record<string, unknown> };
    expect(doc.openapi).toBe("3.1.0");
    const served = app.routes
      .filter((r) => r.method === "GET" && r.path.startsWith("/v1/") && r.path !== "/v1/openapi.json")
      .map((r) => r.path.replace(/:(\w+)/g, "{$1}"));
    expect([...new Set(served)].sort()).toEqual(ROUTES.map((r) => r.path).sort());
    expect(Object.keys(doc.paths).sort()).toEqual(ROUTES.map((r) => r.path).sort());
  });
});

describe("authorization layer (not mounted on public routes)", () => {
  const principal = (perms: string[]): Principal => ({
    id: "u1",
    roles: [],
    permissions: new Set(perms) as Principal["permissions"],
  });
  const make = (p: Principal | null) => {
    const a = new Hono<AuthzEnv>();
    a.use("*", async (c, next) => {
      c.set("requestId", "t");
      await next();
    });
    a.use("*", authenticate({ authenticate: async () => p }));
    a.post("/publish", requirePermission("content.publish"), (c) => c.json({ ok: true }));
    return a;
  };
  it("401 without a principal, 403 without the permission, 200 with it", async () => {
    expect((await make(null).request("/publish", { method: "POST" })).status).toBe(401);
    expect((await make(principal(["content.edit"])).request("/publish", { method: "POST" })).status).toBe(
      403,
    );
    expect((await make(principal(["content.publish"])).request("/publish", { method: "POST" })).status).toBe(
      200,
    );
  });
});
