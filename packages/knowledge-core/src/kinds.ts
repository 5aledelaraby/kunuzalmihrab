/**
 * Registry of knowledge entity kinds and the module that owns each one.
 * Every knowledge item in MIHRAB is an entity of exactly one kind, with a stable id
 * `<kind>:<key>`. Domain tables hold the data; the entity registry holds identity,
 * labels, status and history — never a second copy of the content.
 */
export const MODULES = [
  "quran",
  "audio",
  "radio",
  "hadith",
  "tafsir",
  "aqeedah",
  "fiqh",
  "seerah",
  "history",
  "people",
  "books",
  "supplications",
  "learning",
  "encyclopedia",
  "sources",
] as const;
export type Module = (typeof MODULES)[number];

export interface KindDefinition {
  module: Module;
  description: string;
  /** Pattern for the key part of the id (after "<kind>:"). */
  key: RegExp;
  /** Implemented = domain tables and data exist in this repository. */
  implemented: boolean;
}

const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const providerId = /^[a-z0-9]+-\d+$/; // e.g. mp3quran-123 (namespaced provider id)

export const ENTITY_KINDS = {
  surah: {
    module: "quran",
    description: "A surah of the Quran",
    key: /^(?:[1-9]|[1-9]\d|10\d|11[0-4])$/,
    implemented: true,
  },
  ayah: {
    module: "quran",
    description: "A verse, keyed surah:ayah (Hafs numbering)",
    key: /^\d{1,3}:\d{1,3}$/,
    implemented: true,
  },
  "quran-edition": {
    module: "quran",
    description: "A versioned Quran text or translation edition",
    key: /^[a-z0-9-]+@\d+$/,
    implemented: true,
  },
  reciter: { module: "audio", description: "A Quran reciter", key: providerId, implemented: true },
  recitation: {
    module: "audio",
    description: "A complete recitation (moshaf) by a reciter",
    key: providerId,
    implemented: true,
  },
  riwayah: {
    module: "audio",
    description: "A riwayah (transmission) of the Quran",
    key: providerId,
    implemented: true,
  },
  "radio-station": { module: "radio", description: "A Quran radio station", key: slug, implemented: false },
  "hadith-collection": {
    module: "hadith",
    description: "A hadith collection (e.g. Sahih al-Bukhari)",
    key: slug,
    implemented: false,
  },
  hadith: {
    module: "hadith",
    description: "One narration in a collection under a numbering scheme",
    key: /^[a-z0-9-]+\/[a-z0-9-]+\/[0-9a-z.-]+$/,
    implemented: false,
  },
  "tafsir-work": { module: "tafsir", description: "A work of tafsir", key: slug, implemented: false },
  "tafsir-entry": {
    module: "tafsir",
    description: "A tafsir passage on a verse range",
    key: /^[a-z0-9-]+\/\d{1,3}:\d{1,3}(?:-\d{1,3})?$/,
    implemented: false,
  },
  "fiqh-issue": { module: "fiqh", description: "A jurisprudential question", key: slug, implemented: false },
  fatwa: {
    module: "fiqh",
    description: "A fatwa issued by a named institution or scholar",
    key: slug,
    implemented: false,
  },
  person: {
    module: "people",
    description: "A person: scholar, author, narrator, companion, prophet",
    key: slug,
    implemented: false,
  },
  book: { module: "books", description: "A book (work)", key: slug, implemented: false },
  "book-edition": {
    module: "books",
    description: "A specific edition of a book",
    key: /^[a-z0-9-]+@[a-z0-9-]+$/,
    implemented: false,
  },
  event: { module: "history", description: "A historical event", key: slug, implemented: false },
  place: { module: "history", description: "A place", key: slug, implemented: false },
  topic: {
    module: "encyclopedia",
    description: "A topic in the knowledge taxonomy",
    key: /^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/,
    implemented: false,
  },
  article: {
    module: "encyclopedia",
    description: "An encyclopedia article (any discipline)",
    key: /^[a-z]{2}\/[a-z0-9-]+$/,
    implemented: false,
  },
  supplication: {
    module: "supplications",
    description: "A supplication or dhikr",
    key: slug,
    implemented: false,
  },
  course: { module: "learning", description: "A course", key: slug, implemented: false },
  lesson: {
    module: "learning",
    description: "A lesson within a course",
    key: /^[a-z0-9-]+\/[a-z0-9-]+$/,
    implemented: false,
  },
} as const satisfies Record<string, KindDefinition>;

export type EntityKind = keyof typeof ENTITY_KINDS;
export const ENTITY_KIND_IDS = Object.keys(ENTITY_KINDS) as EntityKind[];

export const isEntityKind = (v: string): v is EntityKind => v in ENTITY_KINDS;
