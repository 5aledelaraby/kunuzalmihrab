import type { APIRoute } from "astro";
import { LOCALE_INFO, LOCALES, t } from "@mihrab/i18n";
import { placeText } from "../../../lib/place-text";

/** The words of a notification in every language, for the server that sends it (apps/api/src/push-hub.ts). */
export const GET: APIRoute = () =>
  new Response(
    JSON.stringify(
      Object.fromEntries(
        LOCALES.map((l) => {
          const { title, welcome } = placeText(l).remind;
          return [l, { dir: LOCALE_INFO[l].dir, brand: t(l, "brand.name"), title, welcome }];
        }),
      ),
    ),
    { headers: { "content-type": "application/json; charset=utf-8" } },
  );
