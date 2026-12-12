/**
 * The memorization page in more languages: each file maps the page's English text to that
 * language. Missing languages and entries show the English.
 */
import type { Locale } from "@mihrab/i18n";
import ms from "./ms.json";
import es from "./es.json";
import ru from "./ru.json";
import bn from "./bn.json";
import fr from "./fr.json";
import id from "./id.json";
import tr from "./tr.json";
import ur from "./ur.json";

export const HIFZ_TR: Partial<Record<Locale, Record<string, string>>> = { id, ur, tr, fr, bn, ms, es, ru };
