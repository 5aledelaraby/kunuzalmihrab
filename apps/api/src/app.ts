import { D1QuranSearch, KnowledgeRepository, QuranRepository, ReciterRepository } from "@mihrab/database";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { CACHE, type AppDeps, type AppEnv, type Services } from "./context";
import { handleError, problem } from "./errors";
import { quranRoutes } from "./routes/quran";
import { reciterRoutes } from "./routes/reciters";
import { knowledgeRoutes } from "./routes/knowledge";
import { openApiDocument } from "./openapi";
import { searchRoutes } from "./routes/search";
import { systemRoutes } from "./routes/system";

export * from "./context";

export function createApp(deps: AppDeps) {
  const app = new Hono<AppEnv>();
  const repoOpts = { allowUnverified: deps.config.allowUnverified };
  const quran = new QuranRepository(deps.db, repoOpts);
  const services: Services = {
    config: deps.config,
    db: deps.db,
    quran,
    reciters: new ReciterRepository(deps.db, repoOpts),
    search: new D1QuranSearch(deps.db, quran),
    knowledge: new KnowledgeRepository(deps.db, { allowUnverified: deps.config.allowUnverified }),
  };

  app.use("*", async (c, next) => {
    const id = c.req.header("cf-ray") ?? crypto.randomUUID();
    c.set("requestId", id);
    c.set("services", services);
    const started = Date.now();
    await next();
    c.header("x-request-id", id);
    console.info(
      JSON.stringify({
        level: "info",
        requestId: id,
        method: c.req.method,
        path: c.req.path,
        status: c.res.status,
        ms: Date.now() - started,
      }),
    );
  });

  app.use(
    "*",
    secureHeaders({
      contentSecurityPolicy: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      crossOriginResourcePolicy: "cross-origin",
      referrerPolicy: "strict-origin-when-cross-origin",
    }),
  );

  app.use(
    "*",
    cors({
      origin: (origin) => (deps.config.allowedOrigins.includes(origin) ? origin : null),
      allowMethods: ["GET", "HEAD", "OPTIONS"],
      maxAge: 86400,
    }),
  );

  app.use("/v1/*", async (c, next) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(c.req.method)) return problem(c, 405, "Method not allowed");
    if (deps.rateLimiter) {
      const key = c.req.header("cf-connecting-ip") ?? "anonymous";
      const { success } = await deps.rateLimiter.limit({ key });
      if (!success) return problem(c, 429, "Too many requests", "Please slow down and try again shortly.");
    }
    await next();
  });

  app.route("/v1", systemRoutes());
  app.route("/v1/quran", quranRoutes());
  app.route("/v1", reciterRoutes());
  app.route("/v1/search", searchRoutes());
  app.route("/v1/knowledge", knowledgeRoutes());
  app.get("/v1/openapi.json", (c) => {
    c.header("cache-control", CACHE.directory);
    return c.json(openApiDocument(deps.config.version));
  });

  app.notFound((c) => problem(c, 404, "Not found", `No route for ${c.req.method} ${c.req.path}`));
  app.onError(handleError);
  return app;
}
