import { TOPICS } from "./topics";
import { MORE_TOPICS } from "./topics-more";

interface SurahTopic {
  slug: string;
  name: string;
  /** How many of the topic's ayahs are in this surah. */
  here: number;
  /** The share of the topic's ayahs that are in this surah: high when the surah is the place to read it. */
  share: number;
}

/** Slugs whose Arabic and English pages moved to the stories. */
const MOVED = new Set(["musa-alkhidr"]);

function build(ar: boolean): Map<number, SurahTopic[]> {
  const out = new Map<number, SurahTopic[]>();
  const all = [
    ...TOPICS.map((x) => ({ slug: x.slug, name: ar ? x.ar : x.en, keys: x.keys })),
    ...(ar ? MORE_TOPICS.map((x) => ({ slug: x.slug, name: x.ar, keys: x.keys })) : []),
  ];
  const seen = new Set<string>();
  for (const x of all) {
    if (MOVED.has(x.slug) || seen.has(x.slug)) continue;
    seen.add(x.slug);
    const keys = [...new Set(x.keys)];
    const count = new Map<number, number>();
    for (const k of keys) {
      const s = Number(k.split(":")[0]);
      count.set(s, (count.get(s) ?? 0) + 1);
    }
    for (const [s, here] of count) {
      const list = out.get(s) ?? [];
      list.push({ slug: x.slug, name: x.name, here, share: here / keys.length });
      out.set(s, list);
    }
  }
  for (const list of out.values())
    list.sort((a, b) => b.share * b.here - a.share * a.here || b.share - a.share);
  return out;
}

const BUILT = { ar: build(true), en: build(false) };

/** The topics that this surah's ayahs speak about, the ones it holds most of first. */
export function topicsOfSurah(surah: number, ar: boolean, limit = 14): SurahTopic[] {
  return (BUILT[ar ? "ar" : "en"].get(surah) ?? []).slice(0, limit);
}
