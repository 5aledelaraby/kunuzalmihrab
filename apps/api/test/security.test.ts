/**
 * Security review (2026-12): hostile requests against every public route, in the
 * production configuration unless stated. Expected: no 5xx, no stack traces, no data
 * from unverified sources, no write methods, no CORS for unknown origins.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_RECITERS_DIR, loadRecitersDataset } from "@mihrab/audio/node";
import { buildFullSeed, createMigratedDatabase, execStatements } from "@mihrab/database/node";
import { DEFAULT_QURAN_DIR, loadQuranDataset, sha256 } from "@mihrab/quran/node";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { parseConfig } from "../src/config";
import { ROUTES } from "../src/openapi";

let prod: ReturnType<typeof createApp>;
let dev: ReturnType<typeof createApp>;
beforeAll(() => {
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const q = loadQuranDataset();
  const r = loadRecitersDataset();
  const db = createMigratedDatabase();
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
  prod = createApp({
    db,
    config: parseConfig({ ENVIRONMENT: "production", ALLOWED_ORIGINS: "https://mihrab.example" }),
  });
  dev = createApp({
    db,
    config: parseConfig({ ENVIRONMENT: "development", ALLOW_UNVERIFIED_LICENSES: "true" }),
  });
});

const concrete = (path: string) =>
  path.replace("{n}", "2").replace("{key}", "2:255").replace("{id}", "1").replace("{slug}", "x");

describe("licence gate on every read path", () => {
  it("production withholds entities, relations, paths and suggestions from unverified sources", async () => {
    for (const url of [
      "/v1/knowledge/entity?id=reciter:mp3quran-102",
      "/v1/knowledge/entity?id=ayah:2:255",
      "/v1/knowledge/relations?id=surah:1",
      "/v1/knowledge/paths?from=ayah:1:1&to=surah:1",
      "/v1/quran/surahs",
      "/v1/reciters",
    ])
      expect([url, (await prod.request(url)).status]).toEqual([url, 451]);
    const sug = (await (await prod.request("/v1/search/suggest?q=albaqara")).json()) as { data: unknown[] };
    expect(sug.data).toEqual([]);
    // The same requests work in development, where unverified data is allowed on purpose.
    expect((await dev.request("/v1/knowledge/entity?id=ayah:2:255")).status).toBe(200);
    expect(
      ((await (await dev.request("/v1/search/suggest?q=albaqara")).json()) as { data: unknown[] }).data
        .length,
    ).toBeGreaterThan(0);
  });
});

describe("hostile requests", () => {
  it("refuses every write method on every route, including method-override tricks", async () => {
    for (const r of ROUTES) {
      const url = concrete(r.path);
      for (const method of ["POST", "PUT", "PATCH", "DELETE"])
        expect([method, url, (await prod.request(url, { method })).status]).toEqual([method, url, 405]);
      const overridden = await prod.request(`${url}?_method=DELETE`, {
        method: "POST",
        headers: { "x-http-method-override": "GET" },
      });
      expect(overridden.status).toBe(405);
    }
  });

  it("never answers 5xx or leaks internals for malformed input", async () => {
    const hostile = [
      "' OR 1=1 --",
      '"',
      "NEAR(a b)",
      "*",
      "a AND OR NOT",
      "^",
      "x".repeat(5000),
      "‮evil",
      "%00",
      "../../etc/passwd",
      "<script>alert(1)</script>",
      "١٢٣",
      "",
    ];
    const urls: string[] = [];
    for (const h of hostile) {
      const v = encodeURIComponent(h);
      urls.push(
        `/v1/search?q=${v}`,
        `/v1/search?q=a&limit=${v}&offset=${v}`,
        `/v1/search/suggest?q=${v}`,
        `/v1/quran/verses/${v}`,
        `/v1/quran/surahs/${v}`,
        `/v1/quran/pages/${v}`,
        `/v1/knowledge/entity?id=${v}`,
        `/v1/knowledge/relations?id=${v}&limit=${v}`,
        `/v1/knowledge/paths?from=${v}&to=${v}&maxDepth=${v}`,
        `/v1/reciters?q=${v}&limit=${v}`,
      );
    }
    urls.push(
      "/v1/search?q=a&limit=-1",
      "/v1/search?q=a&limit=100000",
      "/v1/search?q=a&q=b",
      "/v1/knowledge/paths?from=ayah:1:1&to=ayah:114:6&maxDepth=99",
    );
    for (const app of [prod, dev])
      for (const url of urls) {
        const res = await app.request(url);
        expect([url, res.status < 500]).toEqual([url, true]);
        const text = await res.text();
        expect(text).not.toMatch(/at \w+ \(|node_modules|SQLITE_|stack/i);
        if (res.status >= 400) expect(res.headers.get("content-type")).toMatch(/problem\+json/);
      }
  }, 120_000);

  it("gives CORS only to configured origins, also on preflight and for the null origin", async () => {
    const pre = (origin: string) =>
      prod.request("/v1/quran/surahs", {
        method: "OPTIONS",
        headers: { origin, "access-control-request-method": "GET" },
      });
    expect((await pre("https://mihrab.example")).headers.get("access-control-allow-origin")).toBe(
      "https://mihrab.example",
    );
    for (const o of [
      "https://evil.example",
      "null",
      "https://mihrab.example.evil.com",
      "http://mihrab.example",
    ])
      expect([o, (await pre(o)).headers.get("access-control-allow-origin")]).toEqual([o, null]);
  });

  it("sends security headers on errors too, and exposes no admin or write route", async () => {
    for (const url of ["/v1/nope", "/v1/admin/users", "/v1/editorial/items", "/v1/knowledge/entity?id=bad"]) {
      const res = await prod.request(url);
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.headers.get("x-content-type-options")).toBe("nosniff");
      expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
    }
  });
});
