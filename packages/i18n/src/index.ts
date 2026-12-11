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

export * from "./locales";
export type { MessageKey };

const MESSAGES: Record<Locale, Record<MessageKey, string>> = {
  ar,
  en,
  fr,
  id,
  it,
  nl,
  pt,
  ru,
  sq,
  th,
  tr,
  ur,
  zh,
  ms,
  es,
  sw,
  vi,
  bn,
  fa,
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
