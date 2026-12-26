import { isDisplayable, type LicenseStatus } from "@mihrab/content";
import { correctSurahName } from "@mihrab/quran";
import {
  ContentUnavailableError,
  NotFoundError,
  placeholders,
  type RepositoryOptions,
  type SqlDatabase,
} from "./sql";

export interface EditionRow {
  id: string;
  kind: "script" | "translation";
  language: string;
  name: string;
  author: string | null;
  sourceId: string;
  licenseStatus: LicenseStatus;
  /** Status of the edition's quran_text review item (null if none). */
  reviewStatus: string | null;
}

export interface SurahRow {
  number: number;
  nameArabic: string;
  nameSimple: string;
  nameComplex: string;
  revelationPlace: "makkah" | "madinah";
  revelationOrder: number;
  bismillahPre: boolean;
  versesCount: number;
  pages: [number, number];
}

export interface AyahView {
  key: string;
  surah: number;
  ayah: number;
  juz: number;
  hizb: number;
  rub: number;
  page: number;
  sajdah: number | null;
  /** edition id → text, only for displayable editions. */
  texts: Record<string, string>;
}

type AyahFilter =
  { by: "surah" | "page" | "juz" | "hizb"; value: number } | { by: "key"; surah: number; ayah: number };

const SURAH_SELECT = `SELECT number, name_arabic AS nameArabic, name_simple AS nameSimple, name_complex AS nameComplex,
  revelation_place AS revelationPlace, revelation_order AS revelationOrder, bismillah_pre AS bismillahPre,
  verses_count AS versesCount, page_start AS pageStart, page_end AS pageEnd FROM surahs`;

type RawSurah = Omit<SurahRow, "bismillahPre" | "pages"> & {
  bismillahPre: number;
  pageStart: number;
  pageEnd: number;
};
const toSurah = ({ pageStart, pageEnd, bismillahPre, ...r }: RawSurah): SurahRow => ({
  ...r,
  nameArabic: correctSurahName(r.number, r.nameArabic),
  bismillahPre: bismillahPre === 1,
  pages: [pageStart, pageEnd],
});

export class QuranRepository {
  private editionsCache: EditionRow[] | null = null;

  constructor(
    private readonly db: SqlDatabase,
    private readonly opts: RepositoryOptions,
  ) {}

  async editions(): Promise<EditionRow[]> {
    if (!this.editionsCache) {
      const { results } = await this.db
        .prepare(
          `SELECT e.id, e.kind, e.language, e.name, e.author, e.source_id AS sourceId, s.license_status AS licenseStatus,
                  c.status AS reviewStatus
           FROM quran_editions e JOIN sources s ON s.id = e.source_id
           LEFT JOIN content_items c ON c.entity_id = 'quran-edition:' || e.id || '@' || e.version AND c.type = 'quran_text'
           WHERE e.status = 'active' ORDER BY e.kind, e.id`,
        )
        .all<EditionRow>();
      this.editionsCache = results;
    }
    return this.editionsCache;
  }

  /** Editions that may be shown under the current licence policy. */
  /**
   * Editions that may be shown: a verified licence (owner's side) AND, outside development,
   * a published quran_text review item (editorial + scholarly approvals, enforced by the
   * database). Review 2026-12: before this, an owner's import and licence approval alone
   * would have put Quran text in production.
   */
  async displayableEditions(): Promise<EditionRow[]> {
    return (await this.editions()).filter(
      (e) =>
        isDisplayable(e.licenseStatus, this.opts) &&
        (this.opts.allowUnverified || e.reviewStatus === "published"),
    );
  }

  /**
   * Review 2026-12: surah metadata (names, revelation place, verse counts, pages) comes
   * from the same provider as the text and was shown in production regardless of its
   * licence. It now follows the same rule as the editions.
   */
  private async assertMetadataDisplayable(): Promise<void> {
    const { results } = await this.db
      .prepare(
        "SELECT DISTINCT s.license_status AS status FROM surahs x JOIN sources s ON s.id = x.source_id",
      )
      .all<{ status: LicenseStatus }>();
    const blocked = results.filter((r) => !isDisplayable(r.status, this.opts));
    if (blocked.length > 0)
      throw new ContentUnavailableError(
        "Surah information may not be displayed until its source licence is verified.",
        blocked.some((r) => r.status === "restricted") ? "license_restricted" : "license_unverified",
      );
  }

  async listSurahs(): Promise<SurahRow[]> {
    await this.assertMetadataDisplayable();
    const { results } = await this.db.prepare(`${SURAH_SELECT} ORDER BY number`).all<RawSurah>();
    return results.map(toSurah);
  }

  async getSurah(n: number): Promise<SurahRow> {
    await this.assertMetadataDisplayable();
    const row = await this.db.prepare(`${SURAH_SELECT} WHERE number = ?`).bind(n).first<RawSurah>();
    if (!row) throw new NotFoundError(`Surah ${n} not found`);
    return toSurah(row);
  }

  /**
   * Verses with texts for the requested editions. Unknown edition ids are ignored;
   * if none of the requested editions may be displayed, ContentUnavailableError is thrown.
   */
  async ayahs(
    filter: AyahFilter,
    editionIds?: string[],
  ): Promise<{ editions: EditionRow[]; ayahs: AyahView[] }> {
    const allowed = await this.displayableEditions();
    const all = await this.editions();
    const requested = editionIds?.length ? all.filter((e) => editionIds.includes(e.id)) : all;
    const editions = allowed.filter((e) => requested.some((r) => r.id === e.id));
    if (editions.length === 0) {
      if (requested.length > 0 && requested.every((e) => isDisplayable(e.licenseStatus, this.opts)))
        throw new ContentUnavailableError(
          "The requested Quran editions have not yet passed editorial and scholarly review.",
          "review_pending",
        );
      const restricted = requested.some((e) => e.licenseStatus === "restricted");
      throw new ContentUnavailableError(
        "None of the requested Quran editions may be displayed until their licence is verified.",
        restricted ? "license_restricted" : "license_unverified",
      );
    }

    const where = filter.by === "key" ? "a.surah = ? AND a.ayah = ?" : `a.${filter.by} = ?`;
    const params = filter.by === "key" ? [filter.surah, filter.ayah] : [filter.value];
    const { results } = await this.db
      .prepare(
        `SELECT a.id, a.surah, a.ayah, a.juz, a.hizb, a.rub, a.page, a.sajdah, t.edition_id AS editionId, t.text
         FROM ayahs a JOIN ayah_texts t ON t.ayah_id = a.id
         WHERE ${where} AND t.edition_id IN (${placeholders(editions.length)})
         ORDER BY a.id`,
      )
      .bind(...params, ...editions.map((e) => e.id))
      .all<{
        id: number;
        surah: number;
        ayah: number;
        juz: number;
        hizb: number;
        rub: number;
        page: number;
        sajdah: number | null;
        editionId: string;
        text: string;
      }>();

    const byId = new Map<number, AyahView>();
    for (const r of results) {
      let v = byId.get(r.id);
      if (!v) {
        v = {
          key: `${r.surah}:${r.ayah}`,
          surah: r.surah,
          ayah: r.ayah,
          juz: r.juz,
          hizb: r.hizb,
          rub: r.rub,
          page: r.page,
          sajdah: r.sajdah,
          texts: {},
        };
        byId.set(r.id, v);
      }
      v.texts[r.editionId] = r.text;
    }
    const ayahs = [...byId.values()];
    if (ayahs.length === 0) throw new NotFoundError("No verses match");
    return { editions, ayahs };
  }
}
