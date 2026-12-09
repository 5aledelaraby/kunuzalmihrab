// Kunuz Al Mihrab production edge: one canonical address, then the static site.
// - www.kunuzalmihrab.com → https://kunuzalmihrab.com (301, path and query kept)
// - "/" → "/ar" (301; Arabic is the default locale)
// Everything else is served from the built site (apps/website/dist) with its _headers.
// HTTP → HTTPS is handled by Cloudflare ("Always Use HTTPS" and HSTS from _headers).

const CANONICAL_HOST = "kunuzalmihrab.com";

export default {
  async fetch(
    request: Request,
    env: { ASSETS: { fetch: (r: Request) => Promise<Response> } },
  ): Promise<Response> {
    const url = new URL(request.url);
    if (url.hostname === `www.${CANONICAL_HOST}`) {
      url.hostname = CANONICAL_HOST;
      url.protocol = "https:";
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname === "/") {
      url.pathname = "/ar";
      return Response.redirect(url.toString(), 301);
    }
    return env.ASSETS.fetch(request);
  },
};
