import type { Locale } from "./locales";
import { ar, type MessageKey } from "./messages/ar";
import { en } from "./messages/en";

export * from "./locales";
export type { MessageKey };

const MESSAGES: Record<Locale, Record<MessageKey, string>> = { ar, en };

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
