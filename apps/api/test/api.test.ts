import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_RECITERS_DIR, loadRecitersDataset } from "@mihrab/audio/node";
import {
  AyahListResponse,
  HealthSchema,
  ProblemSchema,
  ReciterDetailResponse,
  ReciterListResponse,
  RiwayatResponse,
  SearchResponse,
  SourcesResponse,
  SurahDetailResponse,
  SurahListResponse,
} from "@mihrab/contracts";
import { buildFullSeed, createMigratedDatabase, execStatements } from "@mihrab/database/node";
import { DEFAULT_QURAN_DIR, loadQuranDataset, sha256 } from "@mihrab/quran/node";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { parseConfig } from "../src/config";

const quran = loadQuranDataset();
const reciters = loadRecitersDataset();

function seeded() {
  const db = createMigratedDatabase();
  execStatements(
    db.raw,
    buildFullSeed({
      quran: { ...quran, manifestSha: sha256(readFileSync(join(DEFAULT_QURAN_DIR, "manifest.json"))) },
      reciters: {
        sources: reciters.manifest.sources,
        manifestSha: sha256(readFileSync(join(DEFAULT_RECITERS_DIR, "manifest.json"))),
        generatedAt: reciters.manifest.generatedAt,
        reciters: reciters.reciters,
        riwayat: reciters.riwayat,
        moshafTypes: reciters.moshafTypes,
      },
    }),
  );
  return db;
}

const devConfig = parseConfig({
  ENVIRONMENT: "development",
  ALLOW_UNVERIFIED_LICENSES: "true",
  ALLOWED_ORIGINS: "http://localhost:4321",
});
let db: ReturnType<typeof seeded>;
let app: ReturnType<typeof createApp>;
beforeAll(() => {
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  db = seeded();
  app = createApp({ db, config: devConfig });
});

const get = async (path: string, headers: Record<string, string> = {}) => {
  const res = await app.request(path, { headers });
  return { res, body: (await res.json()) as unknown };
};

describe("config", () => {
  it("allows licence-pending content in production only with both owner switches", () => {
    const prod = (vars: Record<string, string>) =>
      parseConfig({ ENVIRONMENT: "production", ...vars }).allowUnverified;
    expect(prod({ ALLOW_UNVERIFIED_LICENSES: "true", PUBLISH_PENDING_IN_PRODUCTION: "true" })).toBe(true);
    expect(prod({ PUBLISH_PENDING_IN_PRODUCTION: "true" })).toBe(false);
    expect(prod({ ALLOW_UNVERIFIED_LICENSES: "false", PUBLISH_PENDING_IN_PRODUCTION: "true" })).toBe(false);
  });

  it("does not allow unverified licences in production from ALLOW_UNVERIFIED_LICENSES alone", () => {
    expect(
      parseConfig({ ENVIRONMENT: "production", ALLOW_UNVERIFIED_LICENSES: "true" }).allowUnverified,
    ).toBe(false);
    expect(parseConfig({ ENVIRONMENT: "staging", ALLOW_UNVERIFIED_LICENSES: "true" }).allowUnverified).toBe(
      true,
    );
    expect(() => parseConfig({ ENVIRONMENT: "prod" })).toThrow();
  });
});

describe("contract: Quran endpoints", () => {
  it("GET /v1/quran/surahs", async () => {
    const { res, body } = await get("/v1/quran/surahs");
    expect(res.status).toBe(200);
    const parsed = SurahListResponse.parse(body);
    expect(parsed.data).toHaveLength(114);
    expect(parsed.meta.licenseMode).toBe("includes_pending");
    expect(res.headers.get("cache-control")).toContain("s-maxage");
  });

  it("GET /v1/quran/surahs/1 returns the stored text unchanged", async () => {
    const { body } = await get("/v1/quran/surahs/1");
    const parsed = SurahDetailResponse.parse(body);
    expect(parsed.data.ayahs).toHaveLength(7);
    parsed.data.ayahs.forEach((a, i) => expect(a.texts.uthmani).toBe(quran.ayahs[i]!.textUthmani));
  });

  it("GET /v1/quran/verses/2:255 with selected editions", async () => {
    const { body } = await get("/v1/quran/verses/2:255?editions=uthmani,en-saheeh");
    const parsed = AyahListResponse.parse(body);
    expect(Object.keys(parsed.data.ayahs[0]!.texts).sort()).toEqual(["en-saheeh", "uthmani"]);
  });

  it("GET pages, juz and hizb", async () => {
    expect(AyahListResponse.parse((await get("/v1/quran/pages/1")).body).data.ayahs).toHaveLength(7);
    expect(
      AyahListResponse.parse((await get("/v1/quran/juz/30?editions=uthmani")).body).data.ayahs.at(-1)?.key,
    ).toBe("114:6");
    expect(
      AyahListResponse.parse((await get("/v1/quran/hizb/1?editions=simple")).body).data.ayahs[0]?.key,
    ).toBe("1:1");
  });
});

describe("contract: reciters, search, sources, health", () => {
  it("GET /v1/reciters with filter and pagination", async () => {
    const { body } = await get("/v1/reciters?limit=5&offset=0");
    const parsed = ReciterListResponse.parse(body);
    expect(parsed.data.items).toHaveLength(5);
    expect(parsed.data.total).toBe(reciters.reciters.length);
  });

  it("GET /v1/reciters/:id and /v1/riwayat", async () => {
    const id = reciters.reciters[0]!.id;
    const detail = ReciterDetailResponse.parse((await get(`/v1/reciters/${id}`)).body);
    expect(detail.data.recitations.length).toBeGreaterThan(0);
    expect(RiwayatResponse.parse((await get("/v1/riwayat")).body).data.length).toBeGreaterThan(0);
  });

  it("GET /v1/search finds Arabic without diacritics", async () => {
    const { body } = await get(`/v1/search?q=${encodeURIComponent("قل هو الله احد")}&mode=phrase`);
    const parsed = SearchResponse.parse(body);
    expect(parsed.data.hits[0]?.id).toBe("112:1");
    expect(parsed.data.provider).toBe("d1-fts5");
  });

  it("GET /v1/sources lists provenance", async () => {
    const parsed = SourcesResponse.parse((await get("/v1/sources")).body);
    expect(parsed.data.map((s) => s.id)).toContain("quran-com-api-v4");
  });

  it("GET /v1/health", async () => {
    const { res, body } = await get("/v1/health");
    expect(res.status).toBe(200);
    expect(HealthSchema.parse(body).checks.quranData?.ok).toBe(true);
  });
});

describe("errors are explicit problem documents", () => {
  const cases: [string, number][] = [
    ["/v1/quran/surahs/0", 400],
    ["/v1/quran/surahs/115", 400],
    ["/v1/quran/surahs/abc", 400],
    ["/v1/quran/verses/1:8", 400],
    ["/v1/quran/verses/2-255", 400],
    ["/v1/quran/pages/605", 400],
    ["/v1/search", 400],
    ["/v1/search?q=x&limit=999", 400],
    ["/v1/reciters/99999999", 400],
    ["/v1/reciters/999999", 404],
    ["/v1/nothing-here", 404],
  ];
  for (const [path, status] of cases) {
    it(`${path} → ${status}`, async () => {
      const { res, body } = await get(path);
      expect(res.status).toBe(status);
      expect(res.headers.get("content-type")).toContain("application/problem+json");
      const p = ProblemSchema.parse(body);
      expect(p.requestId.length).toBeGreaterThan(0);
    });
  }

  it("rejects non-GET methods", async () => {
    const res = await app.request("/v1/quran/surahs", { method: "POST" });
    expect(res.status).toBe(405);
  });

  it("logs and hides unexpected errors", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const broken = createApp({
      db: {
        prepare: () => {
          throw new Error("boom");
        },
        batch: async () => [],
      },
      config: devConfig,
    });
    const res = await broken.request("/v1/quran/surahs");
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("boom");
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});

describe("production licence gate", () => {
  it("returns 451 for content whose licence is not verified", async () => {
    const prod = createApp({ db, config: parseConfig({ ENVIRONMENT: "production" }) });
    const res = await prod.request("/v1/quran/surahs/1");
    expect(res.status).toBe(451);
    expect((await prod.request("/v1/reciters")).status).toBe(451);
    // Review 2026-12: surah metadata comes from the same provider and follows the same rule.
    expect((await prod.request("/v1/quran/surahs")).status).toBe(451);
  });
});

describe("security", () => {
  it("sets secure headers", async () => {
    const { res } = await get("/v1/quran/surahs");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-frame-options")).toBe("SAMEORIGIN");
    expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect(res.headers.get("strict-transport-security")).toBeTruthy();
    expect(res.headers.get("x-request-id")).toBeTruthy();
  });

  it("allows CORS only for configured origins", async () => {
    expect(
      (await get("/v1/quran/surahs", { origin: "http://localhost:4321" })).res.headers.get(
        "access-control-allow-origin",
      ),
    ).toBe("http://localhost:4321");
    expect(
      (await get("/v1/quran/surahs", { origin: "https://evil.example" })).res.headers.get(
        "access-control-allow-origin",
      ),
    ).toBeNull();
  });

  it("enforces the rate limiter when configured", async () => {
    const limited = createApp({
      db,
      config: devConfig,
      rateLimiter: { limit: async () => ({ success: false }) },
    });
    expect((await limited.request("/v1/quran/surahs")).status).toBe(429);
  });

  it("treats injection attempts as plain search text", async () => {
    const { res } = await get(`/v1/search?q=${encodeURIComponent("'; DROP TABLE ayahs; --")}`);
    expect(res.status).toBe(200);
    expect((await get("/v1/health")).body).toMatchObject({ status: "ok" });
  });
});
