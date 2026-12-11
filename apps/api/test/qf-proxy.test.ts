import { describe, expect, it } from "vitest";
import { handleQf, isQfRoute } from "../src/qf-proxy";

const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;
const call = (path: string, method = "GET") =>
  handleQf(new Request(`https://kunuzalmihrab.com${path}`, { method }), {}, ctx);

describe("Quran Foundation route", () => {
  it("only answers under /qf/", () => {
    expect(isQfRoute("/qf/chapters")).toBe(true);
    expect(isQfRoute("/qfx")).toBe(false);
  });
  it("refuses anything but reading", async () => {
    expect((await call("/qf/chapters", "POST")).status).toBe(405);
  });
  it("refuses endpoints the site does not use", async () => {
    expect((await call("/qf/users/me")).status).toBe(404);
    expect((await call("/qf/../oauth2/token")).status).toBe(404);
    expect((await call("/qf/qiraat/readers")).status).toBe(404);
    expect((await call("/qf/qiraat/junctures/1")).status).toBe(404);
  });

  it("asks for search words before calling the search service", async () => {
    expect((await call("/qf/search")).status).toBe(400);
    expect((await call("/qf/search?query=%3Cscript%3E")).status).toBe(400);
  });
});
