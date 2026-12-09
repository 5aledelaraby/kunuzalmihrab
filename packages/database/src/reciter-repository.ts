import { isDisplayable, type LicenseStatus } from "@mihrab/content";
import { normalizeArabic } from "@mihrab/search";
import { ContentUnavailableError, NotFoundError, type RepositoryOptions, type SqlDatabase } from "./sql";

export interface ReciterSummary {
  id: number;
  nameAr: string;
  nameEn: string | null;
  recitationCount: number;
  riwayahIds: number[];
}

export interface RecitationView {
  id: number;
  nameAr: string;
  nameEn: string | null;
  riwayah: { id: number; nameAr: string; nameEn: string | null };
  server: string;
  audioFormat: string;
  surahs: number[];
}

export interface ReciterDetail {
  id: number;
  nameAr: string;
  nameEn: string | null;
  sourceId: string;
  recitations: RecitationView[];
}

export interface ReciterListQuery {
  q?: string;
  riwayahId?: number;
  limit: number;
  offset: number;
}

export class ReciterRepository {
  constructor(
    private readonly db: SqlDatabase,
    private readonly opts: RepositoryOptions,
  ) {}

  private async assertDisplayable() {
    const row = await this.db
      .prepare(
        `SELECT s.license_status AS status FROM sources s WHERE s.id IN (SELECT DISTINCT source_id FROM reciters) ORDER BY s.license_status`,
      )
      .all<{ status: LicenseStatus }>();
    if (row.results.some((r) => !isDisplayable(r.status, this.opts)))
      throw new ContentUnavailableError(
        "The reciter directory's source licence is not verified yet.",
        "license_unverified",
      );
  }

  async riwayat(): Promise<{ id: number; nameAr: string; nameEn: string | null; recitationCount: number }[]> {
    await this.assertDisplayable();
    const { results } = await this.db
      .prepare(
        `SELECT w.id, w.name_ar AS nameAr, w.name_en AS nameEn, COUNT(r.id) AS recitationCount
         FROM riwayat w LEFT JOIN recitations r ON r.riwayah_id = w.id
         GROUP BY w.id HAVING recitationCount > 0 ORDER BY recitationCount DESC, w.id`,
      )
      .all<{ id: number; nameAr: string; nameEn: string | null; recitationCount: number }>();
    return results;
  }

  async list(q: ReciterListQuery): Promise<{ total: number; items: ReciterSummary[] }> {
    await this.assertDisplayable();
    const where: string[] = [];
    const params: unknown[] = [];
    const term = q.q ? normalizeArabic(q.q) : "";
    if (term) {
      where.push("re.search_name LIKE ? ESCAPE '\\'");
      params.push(`%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
    }
    if (q.riwayahId !== undefined) {
      where.push("EXISTS (SELECT 1 FROM recitations x WHERE x.reciter_id = re.id AND x.riwayah_id = ?)");
      params.push(q.riwayahId);
    }
    const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const total = await this.db
      .prepare(`SELECT COUNT(*) AS n FROM reciters re ${clause}`)
      .bind(...params)
      .first<{ n: number }>();
    const { results } = await this.db
      .prepare(
        `SELECT re.id, re.name_ar AS nameAr, re.name_en AS nameEn, COUNT(r.id) AS recitationCount,
                GROUP_CONCAT(DISTINCT r.riwayah_id) AS riwayahIds
         FROM reciters re JOIN recitations r ON r.reciter_id = re.id
         ${clause} GROUP BY re.id ORDER BY re.name_ar LIMIT ? OFFSET ?`,
      )
      .bind(...params, q.limit, q.offset)
      .all<Omit<ReciterSummary, "riwayahIds"> & { riwayahIds: string }>();
    return {
      total: total?.n ?? 0,
      items: results.map((r) => ({
        ...r,
        riwayahIds: r.riwayahIds
          .split(",")
          .map(Number)
          .sort((a, b) => a - b),
      })),
    };
  }

  async get(id: number): Promise<ReciterDetail> {
    await this.assertDisplayable();
    const reciter = await this.db
      .prepare(
        `SELECT id, name_ar AS nameAr, name_en AS nameEn, source_id AS sourceId FROM reciters WHERE id = ?`,
      )
      .bind(id)
      .first<Omit<ReciterDetail, "recitations">>();
    if (!reciter) throw new NotFoundError(`Reciter ${id} not found`);
    const { results } = await this.db
      .prepare(
        `SELECT r.id, r.name_ar AS nameAr, r.name_en AS nameEn, r.server_url AS server, r.audio_format AS audioFormat,
                w.id AS riwayahId, w.name_ar AS riwayahAr, w.name_en AS riwayahEn,
                (SELECT GROUP_CONCAT(surah) FROM (SELECT surah FROM recitation_surahs s WHERE s.recitation_id = r.id ORDER BY surah)) AS surahs
         FROM recitations r JOIN riwayat w ON w.id = r.riwayah_id
         WHERE r.reciter_id = ? ORDER BY r.id`,
      )
      .bind(id)
      .all<{
        id: number;
        nameAr: string;
        nameEn: string | null;
        server: string;
        audioFormat: string;
        riwayahId: number;
        riwayahAr: string;
        riwayahEn: string | null;
        surahs: string | null;
      }>();
    return {
      ...reciter,
      recitations: results.map((r) => ({
        id: r.id,
        nameAr: r.nameAr,
        nameEn: r.nameEn,
        server: r.server,
        audioFormat: r.audioFormat,
        riwayah: { id: r.riwayahId, nameAr: r.riwayahAr, nameEn: r.riwayahEn },
        surahs: r.surahs ? r.surahs.split(",").map(Number) : [],
      })),
    };
  }
}
