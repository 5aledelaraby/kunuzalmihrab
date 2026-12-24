import type { Locale } from "@mihrab/i18n";
import { STORIES } from "./stories";
import { topicName, topicsIn, type TopicEntry } from "./topic-copy";

interface SurahTopic {
  slug: string;
  name: string;
  /** How many of the topic's ayahs are in this surah. */
  here: number;
  /** The share of the topic's ayahs that are in this surah: high when the surah is the place to read it. */
  share: number;
}

function build(locale: Locale): Map<number, SurahTopic[]> {
  const out = new Map<number, SurahTopic[]>();
  for (const x of topicsIn(locale)) {
    const count = new Map<number, number>();
    for (const k of x.keys) {
      const s = Number(k.split(":")[0]);
      count.set(s, (count.get(s) ?? 0) + 1);
    }
    for (const [s, here] of count) {
      const list = out.get(s) ?? [];
      list.push({ slug: x.slug, name: topicName(x.slug, locale), here, share: here / x.keys.length });
      out.set(s, list);
    }
  }
  for (const list of out.values())
    list.sort((a, b) => b.share * b.here - a.share * a.here || b.share - a.share);
  return out;
}

const BUILT = new Map<Locale, Map<number, SurahTopic[]>>();

/** The topics that this surah's ayahs speak about, the ones it holds most of first. */
export function topicsOfSurah(surah: number, locale: Locale, limit = 14): SurahTopic[] {
  const all = BUILT.get(locale) ?? build(locale);
  BUILT.set(locale, all);
  return (all.get(surah) ?? []).slice(0, limit);
}

/** The stories that tell a good part of a topic's ayahs (Arabic and English only, like the stories). */
export function storiesOfTopic(topic: TopicEntry): typeof STORIES {
  const keys = new Set(topic.keys);
  return STORIES.filter((s) => s.published)
    .map((s) => ({ s, shared: s.keys.filter((k) => keys.has(k)).length }))
    .filter((x) => x.shared >= 3 && x.shared >= 0.2 * Math.min(keys.size, x.s.keys.length))
    .sort((a, b) => b.shared - a.shared)
    .slice(0, 3)
    .map((x) => x.s);
}
