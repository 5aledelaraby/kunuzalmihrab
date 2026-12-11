/** Test stand-in for the "cloudflare:workers" module (only the Workers runtime provides it). */
export class DurableObject<Env = unknown> {
  constructor(
    protected ctx: unknown,
    protected env: Env,
  ) {}
}
