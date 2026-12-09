import { EditionsQuerySchema } from "@mihrab/contracts";
import { Hono } from "hono";
import { CACHE, meta, type AppEnv } from "../context";
import { ValidationError } from "../errors";
import { editionList, intParam, parseQuery } from "../validate";

export function quranRoutes() {
  const r = new Hono<AppEnv>();

  r.get("/editions", async (c) => {
    const s = c.get("services");
    c.header("cache-control", CACHE.directory);
    return c.json({ data: await s.quran.displayableEditions(), meta: meta(s.config) });
  });

  r.get("/surahs", async (c) => {
    const s = c.get("services");
    c.header("cache-control", CACHE.stable);
    return c.json({ data: await s.quran.listSurahs(), meta: meta(s.config) });
  });

  r.get("/surahs/:n", async (c) => {
    const s = c.get("services");
    const n = intParam(c, "n", 1, 114);
    const { editions } = parseQuery(c, EditionsQuerySchema);
    const [surah, verses] = await Promise.all([
      s.quran.getSurah(n),
      s.quran.ayahs({ by: "surah", value: n }, editionList(editions)),
    ]);
    c.header("cache-control", CACHE.stable);
    return c.json({ data: { surah, ...verses }, meta: meta(s.config) });
  });

  r.get("/verses/:key", async (c) => {
    const s = c.get("services");
    const m = /^(\d{1,3}):(\d{1,3})$/.exec(c.req.param("key"));
    if (!m) throw new ValidationError([{ path: "path.key", message: 'expected "surah:ayah", e.g. 2:255' }]);
    const surah = Number(m[1]);
    const ayah = Number(m[2]);
    if (surah < 1 || surah > 114)
      throw new ValidationError([{ path: "path.key", message: "surah must be 1..114" }]);
    const meta_ = await s.quran.getSurah(surah);
    if (ayah < 1 || ayah > meta_.versesCount)
      throw new ValidationError([
        { path: "path.key", message: `surah ${surah} has ${meta_.versesCount} verses` },
      ]);
    const { editions } = parseQuery(c, EditionsQuerySchema);
    c.header("cache-control", CACHE.stable);
    return c.json({
      data: await s.quran.ayahs({ by: "key", surah, ayah }, editionList(editions)),
      meta: meta(s.config),
    });
  });

  for (const [segment, by, max] of [
    ["pages", "page", 604],
    ["juz", "juz", 30],
    ["hizb", "hizb", 60],
  ] as const) {
    r.get(`/${segment}/:n`, async (c) => {
      const s = c.get("services");
      const n = intParam(c, "n", 1, max);
      const { editions } = parseQuery(c, EditionsQuerySchema);
      c.header("cache-control", CACHE.stable);
      return c.json({
        data: await s.quran.ayahs({ by, value: n }, editionList(editions)),
        meta: meta(s.config),
      });
    });
  }
  return r;
}
