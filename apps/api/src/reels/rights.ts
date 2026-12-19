import { ReelsError } from "./errors";

/**
 * Per-recording rights record. Nothing is used in a public video unless its record is `publishable`
 * for that platform and carries evidence. There is no override flag.
 */
export type RightsSource = "quran-foundation" | "mp3quran" | "king-fahd-complex" | "direct";
export type RightsStatus = "publishable" | "pending" | "forbidden";

export interface RightsRecord {
  recordingId: string;
  source: RightsSource;
  reciterId: string;
  reciterNameAr: string;
  reciterNameEn: string;
  riwayah: string;
  permission: {
    /** terms = published terms allow it; written = a letter/email from the rights holder; owner-asserted = the owner states permission exists and takes responsibility; no document on file; none = nothing yet */
    basis: "terms" | "written" | "owner-asserted" | "none";
    /** URL of the terms (with the date read) or the id of the stored letter. Required for publishable. */
    evidence: string | null;
    /** platforms this permission covers, for example ["facebook-reels"] */
    scope: string[];
    verifiedOn: string | null;
    verifiedBy: string | null;
    expiresOn?: string | null;
  };
  /** Text that must appear in the caption (and the reciter's name is shown in the video itself). */
  attribution: { ar: string; en: string };
  status: RightsStatus;
}

export type RightsCheck =
  { ok: true } | { ok: false; code: "RIGHTS_MISSING" | "RIGHTS_NOT_PUBLISHABLE"; reason: string };

export function checkRights(
  record: RightsRecord | undefined | null,
  platform: string,
  now: Date,
): RightsCheck {
  if (!record) return { ok: false, code: "RIGHTS_MISSING", reason: "no rights record for this recording" };
  const no = (reason: string): RightsCheck => ({ ok: false, code: "RIGHTS_NOT_PUBLISHABLE", reason });
  if (record.status !== "publishable") return no(`status is ${record.status}`);
  const p = record.permission;
  if (p.basis === "none") return no("no permission basis");
  if (!p.evidence || p.evidence.trim() === "") return no("no evidence recorded");
  if (!p.verifiedOn || !p.verifiedBy) return no("not verified by a person");
  if (!p.scope.includes(platform)) return no(`permission does not cover ${platform}`);
  if (p.expiresOn && new Date(p.expiresOn).getTime() < now.getTime()) return no("permission expired");
  if (!record.attribution.ar.trim() || !record.attribution.en.trim()) return no("attribution text is empty");
  return { ok: true };
}

export function assertRights(record: RightsRecord | undefined | null, platform: string, now: Date): void {
  const r = checkRights(record, platform, now);
  if (!r.ok) throw new ReelsError(r.code, r.reason);
}

/** Quran Foundation: recording files and finished videos served from our own storage may be kept one week at most. */
export const QF_RETENTION_DAYS = 7;

export function retentionDeadline(fetchedAt: Date, source: RightsSource): Date | null {
  if (source !== "quran-foundation") return null;
  return new Date(fetchedAt.getTime() + QF_RETENTION_DAYS * 86_400_000);
}

export function mustPurge(fetchedAt: Date, source: RightsSource, now: Date): boolean {
  const d = retentionDeadline(fetchedAt, source);
  return d !== null && now.getTime() >= d.getTime() - 3_600_000; // purge an hour early, never late
}

/**
 * A new Quran Foundation recording starts as `pending`: the published terms allow social-media video with credit,
 * but which reciters are cleared still needs Quran Foundation's answer (letter sent 2026-12-19).
 */
export function pendingQuranFoundationRecord(input: {
  reciterId: string;
  reciterNameAr: string;
  reciterNameEn: string;
  riwayah: string;
  surah: number;
}): RightsRecord {
  return {
    recordingId: `qf:${input.reciterId}:${input.surah}`,
    source: "quran-foundation",
    reciterId: input.reciterId,
    reciterNameAr: input.reciterNameAr,
    reciterNameEn: input.reciterNameEn,
    riwayah: input.riwayah,
    permission: { basis: "none", evidence: null, scope: [], verifiedOn: null, verifiedBy: null },
    attribution: {
      ar: `الصوت: مؤسسة القرآن (Quran.com) · القارئ: ${input.reciterNameAr}`,
      en: `Audio: Quran Foundation (Quran.com) · Reciter: ${input.reciterNameEn}`,
    },
    status: "pending",
  };
}

/**
 * Owner decision 2026-12-19: Quran Foundation recordings are treated as cleared for Facebook Reels.
 * The owner reports Quran Foundation's approval; the written reply is not on file and the published terms leave
 * each recording's rights holder to the developer. The record says exactly that, so nothing pretends to be a letter.
 */
export function ownerAssertedQuranFoundationRecord(
  input: Parameters<typeof pendingQuranFoundationRecord>[0],
  platform = "facebook-reels",
): RightsRecord {
  const r = pendingQuranFoundationRecord(input);
  return {
    ...r,
    permission: {
      basis: "owner-asserted",
      evidence:
        "Owner decision 2026-12-19: Quran Foundation approval reported by the owner; no written reply on file. Published terms: api-docs.quran.foundation/legal/developer-terms (updated 2026-11-20).",
      scope: [platform],
      verifiedOn: "2026-12-19",
      verifiedBy: "owner",
    },
    status: "publishable",
  };
}
