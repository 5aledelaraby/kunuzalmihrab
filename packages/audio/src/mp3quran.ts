import type { Track } from "./player";

/**
 * MP3Quran serves one file per surah at `<server>/<NNN>.mp3`.
 * The server base comes from the MP3Quran API (stored with provenance), never guessed.
 */
export function mp3quranSurahUrl(server: string, surah: number): string {
  if (!Number.isInteger(surah) || surah < 1 || surah > 114) throw new RangeError(`Invalid surah ${surah}`);
  const u = new URL(server);
  if (u.protocol !== "https:") throw new Error(`Audio server must use https: ${server}`);
  const base = u.href.endsWith("/") ? u.href : `${u.href}/`;
  return `${base}${String(surah).padStart(3, "0")}.mp3`;
}

export interface RecitationRef {
  reciterId: number;
  recitationId: number;
  reciterName: string;
  server: string;
  /** Surahs this recitation actually contains. */
  surahs: readonly number[];
}

/** Build a queue for a recitation; only surahs that exist in it are included. */
export function recitationQueue(
  rec: RecitationRef,
  surahName: (n: number) => string,
  only?: readonly number[],
): Track[] {
  const wanted = only ? rec.surahs.filter((n) => only.includes(n)) : rec.surahs;
  return wanted.map((n) => ({
    id: `mp3quran:${rec.recitationId}:${n}`,
    title: surahName(n),
    subtitle: rec.reciterName,
    surah: n,
    reciterId: rec.reciterId,
    recitationId: rec.recitationId,
    urls: [mp3quranSurahUrl(rec.server, n)],
  }));
}
