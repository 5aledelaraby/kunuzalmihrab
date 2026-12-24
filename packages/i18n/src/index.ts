import type { Locale } from "./locales";
import { ar, type MessageKey } from "./messages/ar";
import { en } from "./messages/en";
import { fr } from "./messages/fr";
import { id } from "./messages/id";
import { it } from "./messages/it";
import { nl } from "./messages/nl";
import { pt } from "./messages/pt";
import { ru } from "./messages/ru";
import { sq } from "./messages/sq";
import { th } from "./messages/th";
import { tr } from "./messages/tr";
import { ur } from "./messages/ur";
import { zh } from "./messages/zh";
import { ms } from "./messages/ms";
import { es } from "./messages/es";
import { sw } from "./messages/sw";
import { vi } from "./messages/vi";
import { bn } from "./messages/bn";
import { fa } from "./messages/fa";
import type { Translated } from "./messages/translated";

export * from "./locales";
export type { MessageKey };

/** Words of the Arabic and English pages only (messages/translated.ts) are in English elsewhere. */
const complete = (words: Translated): Record<MessageKey, string> => ({ ...en, ...words });

const MESSAGES: Record<Locale, Record<MessageKey, string>> = {
  ar,
  en,
  fr: complete(fr),
  es: complete(es),
  id: complete(id),
  tr: complete(tr),
  ur: complete(ur),
  bn: complete(bn),
  fa: complete(fa),
  ms: complete(ms),
  ru: complete(ru),
  zh: complete(zh),
  pt: complete(pt),
  it: complete(it),
  nl: complete(nl),
  sq: complete(sq),
  th: complete(th),
  sw: complete(sw),
  vi: complete(vi),
};

/**
 * Translate a UI key. `{name}` placeholders are replaced from `vars`.
 * Throws on unknown keys in development builds rather than rendering a raw key silently.
 */
export function t(locale: Locale, key: MessageKey, vars?: Record<string, string | number>): string {
  const template = MESSAGES[locale][key];
  if (template === undefined) throw new Error(`Missing message "${key}" for locale "${locale}"`);
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export function messagesFor(locale: Locale): Readonly<Record<MessageKey, string>> {
  return MESSAGES[locale];
}
