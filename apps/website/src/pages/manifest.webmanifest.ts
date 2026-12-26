import { t } from "@mihrab/i18n";
import type { APIRoute } from "astro";

/** Web app manifest: name, colours and icons for "add to home screen". Arabic is the default locale. */
export const GET: APIRoute = () =>
  new Response(
    JSON.stringify({
      // A stable identity for installs and the Android app (Trusted Web Activity).
      id: "/ar",
      name: t("ar", "brand.name"),
      short_name: t("ar", "brand.name"),
      description: t("ar", "brand.description"),
      lang: "ar",
      dir: "rtl",
      start_url: "/ar",
      scope: "/",
      display: "standalone",
      orientation: "any",
      categories: ["education", "books", "lifestyle"],
      prefer_related_applications: false,
      background_color: "#FFFFFF",
      theme_color: "#FFFFFF",
      icons: [
        { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
        { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        { src: "/favicon.svg", sizes: "any", type: "image/svg+xml" },
      ],
      // Long-press shortcuts on the app icon (Android).
      shortcuts: [
        {
          name: t("ar", "nav.listen"),
          url: "/ar/quran",
          icons: [{ src: "/icon-192.png", sizes: "192x192" }],
        },
        { name: t("ar", "nav.hifz"), url: "/ar/hifz", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
        {
          name: t("ar", "nav.tajweed"),
          url: "/ar/tajweed",
          icons: [{ src: "/icon-192.png", sizes: "192x192" }],
        },
        {
          name: t("ar", "nav.prayer"),
          url: "/ar/prayer",
          icons: [{ src: "/icon-192.png", sizes: "192x192" }],
        },
      ],
    }),
    { headers: { "content-type": "application/manifest+json; charset=utf-8" } },
  );
