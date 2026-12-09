import type { Context } from "hono";
import type { z } from "zod";
import { ValidationError } from "./errors";

export function parseQuery<S extends z.ZodTypeAny>(c: Context, schema: S): z.infer<S> {
  const r = schema.safeParse(c.req.query());
  if (!r.success) throw ValidationError.fromZod(r.error, "query");
  return r.data;
}

export function intParam(c: Context, name: string, min: number, max: number): number {
  const raw = c.req.param(name) ?? "";
  if (!/^\d{1,6}$/.test(raw))
    throw new ValidationError([{ path: `path.${name}`, message: "must be a positive integer" }]);
  const n = Number(raw);
  if (n < min || n > max)
    throw new ValidationError([{ path: `path.${name}`, message: `must be between ${min} and ${max}` }]);
  return n;
}

export const editionList = (s: string | undefined) => (s ? s.split(",") : undefined);
