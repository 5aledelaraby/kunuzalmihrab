/**
 * Registry of external providers and what is known about their terms.
 * termsStatus stays "pending" until a person has read and recorded the terms
 * (see docs/source-policy.md). Nothing here is a claim that use is permitted.
 */
export interface ProviderDescriptor {
  id: string;
  name: string;
  baseUrl: string;
  homepage: string;
  termsStatus: "verified" | "pending" | "restricted";
  provides: string[];
  notes: string;
}

export const PROVIDERS = {
  quranCom: {
    id: "quran-com-api-v4",
    name: "Quran.com API v4",
    baseUrl: "https://api.quran.com/api/v4",
    homepage: "https://quran.com",
    termsStatus: "pending",
    provides: [
      "surah metadata",
      "Uthmani text",
      "simple (imla'i) text",
      "verse layout: juz/hizb/rub/page/sajdah",
      "translations",
    ],
    notes:
      "Public v4 endpoints used without a key. Quran.Foundation also offers an authenticated API; confirm which terms apply and the attribution required. The original publisher of each text and translation must be recorded before production.",
  },
  alQuranCloud: {
    id: "alquran-cloud-api-v1",
    name: "AlQuran.cloud API v1",
    baseUrl: "https://api.alquran.cloud/v1",
    homepage: "https://alquran.cloud",
    termsStatus: "pending",
    provides: ["independent metadata used to cross-check verse counts, juz and sajdah positions"],
    notes: "Used only for cross-checking at import time; none of its text is stored.",
  },
  mp3quran: {
    id: "mp3quran-api-v3",
    name: "MP3Quran API v3",
    baseUrl: "https://www.mp3quran.net/api/v3",
    homepage: "https://mp3quran.net",
    termsStatus: "pending",
    provides: [
      "reciter directory",
      "recitations (moshaf) and riwayat",
      "surah audio file locations",
      "radio stations",
    ],
    notes:
      "Audio is streamed from MP3Quran's own servers (linked, not copied or rebroadcast). Confirm permission and attribution terms for linking and for showing the directory.",
  },
} as const satisfies Record<string, ProviderDescriptor>;
