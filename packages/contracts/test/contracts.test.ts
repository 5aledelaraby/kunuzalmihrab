import { describe, expect, it } from "vitest";
import { ProblemSchema, ReciterListQuerySchema, SearchQuerySchema, SurahListResponse } from "../src";

describe("query contracts", () => {
  it("applies defaults and coerces numbers", () => {
    expect(SearchQuerySchema.parse({ q: " رحمة " })).toEqual({
      q: "رحمة",
      mode: "prefix",
      limit: 20,
      offset: 0,
      sort: "relevance",
      facets: false,
    });
    expect(SearchQuerySchema.parse({ q: "x", limit: "5", surah: "2" })).toMatchObject({ limit: 5, surah: 2 });
  });

  it("rejects out-of-range values", () => {
    expect(SearchQuerySchema.safeParse({ q: "" }).success).toBe(false);
    expect(SearchQuerySchema.safeParse({ q: "x", limit: 500 }).success).toBe(false);
    expect(SearchQuerySchema.safeParse({ q: "x", surah: 115 }).success).toBe(false);
    expect(ReciterListQuerySchema.safeParse({ limit: 0 }).success).toBe(false);
  });
});

describe("response contracts", () => {
  it("requires the meta envelope", () => {
    expect(SurahListResponse.safeParse({ data: [] }).success).toBe(false);
    expect(
      SurahListResponse.safeParse({ data: [], meta: { apiVersion: "1", licenseMode: "verified_only" } })
        .success,
    ).toBe(true);
  });

  it("describes problems", () => {
    expect(
      ProblemSchema.safeParse({ type: "about:blank", title: "Not found", status: 404, requestId: "r1" })
        .success,
    ).toBe(true);
  });
});
