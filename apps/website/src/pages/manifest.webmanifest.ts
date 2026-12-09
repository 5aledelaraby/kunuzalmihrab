import { t } from "@mihrab/i18n";
import type { APIRoute } from "astro";

/** Web app manifest: name, colours and icons for "add to home screen". Arabic is the default locale. */
export const GET: APIRoute = () =>
  new Response(
    JSON.stringify({
      name: t("ar", "brand.name"),
      short_name: t("ar", "brand.name"),
      description: t("ar", "brand.description"),
      lang: "ar",
      dir: "rtl",
      start_url: "/ar",
      scope: "/",
      display: "standalone",
      background_color: "#F6F2E9",
      theme_color: "#123F35",
      icons: [
        { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
        { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        { src: "/favicon.svg", sizes: "any", type: "image/svg+xml" },
      ],
    }),
    { headers: { "content-type": "application/manifest+json; charset=utf-8" } },
  );
