import { z } from "zod";

// The pages' Content Security Policy forbids eval: parse without compiled validators, so zod never
// probes `new Function` (the probe is caught, but browsers still report a CSP violation).
z.config({ jitless: true });

/**
 * Versioned API contracts (v1). Responses are validated against these schemas in
 * contract tests, and clients may parse with them. Breaking changes require /v2.
 */
export const API_VERSION = "1" as const;

export const MetaSchema = z.object({
  apiVersion: z.literal(API_VERSION),
  /** "includes_pending" means some content's licence is not yet verified (non-production only). */
  licenseMode: z.enum(["verified_only", "includes_pending"]),
});

export const envelope = <T extends z.ZodTypeAny>(data: T) => z.object({ data, meta: MetaSchema }).strict();

/** RFC 9457 problem details. */
export const ProblemSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int(),
  detail: z.string().optional(),
  requestId: z.string(),
  errors: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
});
export type Problem = z.infer<typeof ProblemSchema>;

export const HealthSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  version: z.string(),
  environment: z.string(),
  checks: z.record(z.string(), z.object({ ok: z.boolean(), detail: z.string().optional() })),
});

const LicenseStatus = z.enum(["verified", "pending", "restricted", "unknown"]);

export const EditionSchema = z.object({
  id: z.string(),
  kind: z.enum(["script", "translation"]),
  language: z.string(),
  name: z.string(),
  author: z.string().nullable(),
  sourceId: z.string(),
  licenseStatus: LicenseStatus,
});

export const SurahSchema = z.object({
  number: z.number().int().min(1).max(114),
  nameArabic: z.string(),
  nameSimple: z.string(),
  nameComplex: z.string(),
  revelationPlace: z.enum(["makkah", "madinah"]),
  revelationOrder: z.number().int(),
  bismillahPre: z.boolean(),
  versesCount: z.number().int(),
  pages: z.tuple([z.number().int(), z.number().int()]),
});

export const AyahSchema = z.object({
  key: z.string().regex(/^\d{1,3}:\d{1,3}$/),
  surah: z.number().int(),
  ayah: z.number().int(),
  juz: z.number().int(),
  hizb: z.number().int(),
  rub: z.number().int(),
  page: z.number().int(),
  sajdah: z.number().int().nullable(),
  texts: z.record(z.string(), z.string()),
});

export const SurahListResponse = envelope(z.array(SurahSchema));
export const SurahDetailResponse = envelope(
  z.object({ surah: SurahSchema, editions: z.array(EditionSchema), ayahs: z.array(AyahSchema) }),
);
export const AyahListResponse = envelope(
  z.object({ editions: z.array(EditionSchema), ayahs: z.array(AyahSchema) }),
);

export const RiwayahSchema = z.object({
  id: z.number().int(),
  nameAr: z.string(),
  nameEn: z.string().nullable(),
  recitationCount: z.number().int(),
});
export const ReciterSummarySchema = z.object({
  id: z.number().int(),
  nameAr: z.string(),
  nameEn: z.string().nullable(),
  recitationCount: z.number().int(),
  riwayahIds: z.array(z.number().int()),
});
export const ReciterListResponse = envelope(
  z.object({
    total: z.number().int(),
    limit: z.number().int(),
    offset: z.number().int(),
    items: z.array(ReciterSummarySchema),
  }),
);
export const RecitationSchema = z.object({
  id: z.number().int(),
  nameAr: z.string(),
  nameEn: z.string().nullable(),
  riwayah: z.object({ id: z.number().int(), nameAr: z.string(), nameEn: z.string().nullable() }),
  server: z.string().url(),
  audioFormat: z.string(),
  surahs: z.array(z.number().int()),
});
export const ReciterDetailResponse = envelope(
  z.object({
    id: z.number().int(),
    nameAr: z.string(),
    nameEn: z.string().nullable(),
    sourceId: z.string(),
    recitations: z.array(RecitationSchema),
  }),
);
export const RiwayatResponse = envelope(z.array(RiwayahSchema));

export const SearchHitSchema = z.object({
  scope: z.literal("quran"),
  id: z.string(),
  text: z.string(),
  secondary: z.string().optional(),
  matched: z.enum(["arabic", "translation"]),
  score: z.number(),
});
export const SearchResponse = envelope(
  z.object({
    q: z.string(),
    mode: z.enum(["all", "phrase", "prefix"]),
    total: z.number().int(),
    limit: z.number().int(),
    offset: z.number().int(),
    tookMs: z.number(),
    provider: z.string(),
    hits: z.array(SearchHitSchema),
    nextOffset: z.number().int().nullable().optional(),
    facets: z.lazy(() => SearchFacetsSchema).optional(),
  }),
);

export const SourceRecordSchema = z.object({
  id: z.string(),
  kind: z.string(),
  title: z.string(),
  titleAr: z.string().nullable(),
  url: z.string().nullable(),
  retrievedAt: z.string(),
  licenseStatus: LicenseStatus,
  licenseNote: z.string(),
});
export const SourcesResponse = envelope(z.array(SourceRecordSchema));

/** Query parameter schemas shared by the API and its clients. */
export const SearchQuerySchema = z.object({
  q: z.string().trim().min(1).max(200),
  mode: z.enum(["all", "phrase", "prefix"]).default("prefix"),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).max(5000).default(0),
  surah: z.coerce.number().int().min(1).max(114).optional(),
  sort: z.enum(["relevance", "mushaf"]).default("relevance"),
  facets: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
});
export const ReciterListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  riwayah: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(500).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});
export const EditionsQuerySchema = z.object({
  editions: z
    .string()
    .regex(/^[a-z0-9-]+(,[a-z0-9-]+)*$/)
    .max(200)
    .optional(),
});

// ---------------------------------------------------------------------------
// Knowledge core (Addendum V2 §1, §7)
// ---------------------------------------------------------------------------
export const EntityIdQuerySchema = z.object({ id: z.string().min(3).max(200) });
export const RelationsQuerySchema = z.object({
  id: z.string().min(3).max(200),
  predicate: z
    .enum([
      "explains",
      "references",
      "narrated_by",
      "authored_by",
      "translated_from",
      "related_to",
      "discusses",
      "belongs_to",
      "part_of",
      "cites",
      "contrasts_with",
      "has_variant",
      "has_commentary",
      "associated_with_event",
    ])
    .optional(),
  direction: z.enum(["out", "in", "both"]).default("both"),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});
export const PathsQuerySchema = z.object({
  from: z.string().min(3).max(200),
  to: z.string().min(3).max(200),
  maxDepth: z.coerce.number().int().min(1).max(4).default(3),
});

export const EntityResponse = envelope(
  z.object({
    id: z.string(),
    kind: z.string(),
    module: z.string(),
    labelAr: z.string().nullable(),
    labelEn: z.string().nullable(),
    status: z.string(),
    supersededBy: z.string().nullable(),
    references: z.array(
      z.object({
        id: z.number().int(),
        claim: z.string().nullable(),
        sourceId: z.string(),
        sourceTitle: z.string(),
        role: z.enum(["primary", "secondary", "editorial_summary"]),
        authority: z.string(),
        licenseStatus: z.string(),
        locator: z.record(z.string(), z.string()),
      }),
    ),
  }),
);
const EdgeSchema = z.object({
  subjectId: z.string(),
  predicate: z.string(),
  objectId: z.string(),
  basis: z.enum(["source", "editorial", "structural"]),
});
export const RelationsResponse = envelope(
  z.object({
    total: z.number().int(),
    limit: z.number().int(),
    offset: z.number().int(),
    nextOffset: z.number().int().nullable(),
    items: z.array(
      EdgeSchema.extend({
        direction: z.enum(["out", "in"]),
        label: z.string(),
        basisDetail: z.string(),
        other: z.object({ id: z.string(), labelAr: z.string().nullable(), labelEn: z.string().nullable() }),
      }),
    ),
  }),
);
export const PathsResponse = envelope(
  z.array(z.object({ nodes: z.array(z.string()), edges: z.array(EdgeSchema) })),
);

export const SuggestQuerySchema = z.object({
  q: z.string().trim().min(2).max(100),
  kinds: z
    .string()
    .regex(/^(surah|reciter)(,(surah|reciter))*$/)
    .optional(),
  limit: z.coerce.number().int().min(1).max(20).default(8),
});
export const SuggestResponse = envelope(
  z.array(z.object({ entityId: z.string(), kind: z.string(), name: z.string(), score: z.number() })),
);

export const DatasetsResponse = envelope(
  z.array(
    z.object({
      dataset: z.string(),
      generatedAt: z.string(),
      importedAt: z.string(),
      records: z.number().int(),
      status: z.string(),
      sourceId: z.string().nullable(),
      approvedBy: z.string().nullable(),
    }),
  ),
);
const FacetSchema = z.array(z.object({ value: z.number().int(), count: z.number().int() }));
export const SearchFacetsSchema = z.object({ surah: FacetSchema, juz: FacetSchema });
