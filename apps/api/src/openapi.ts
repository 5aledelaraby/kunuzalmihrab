import {
  AyahListResponse,
  DatasetsResponse,
  EditionsQuerySchema,
  EntityIdQuerySchema,
  EntityResponse,
  HealthSchema,
  PathsQuerySchema,
  PathsResponse,
  ProblemSchema,
  RelationsQuerySchema,
  RelationsResponse,
  ReciterDetailResponse,
  ReciterListQuerySchema,
  ReciterListResponse,
  RiwayatResponse,
  SearchQuerySchema,
  SearchResponse,
  SourcesResponse,
  SuggestQuerySchema,
  SuggestResponse,
  SurahDetailResponse,
  SurahListResponse,
} from "@mihrab/contracts";
import { z } from "zod";

type Route = {
  path: string;
  summary: string;
  query?: z.ZodObject;
  pathParams?: { name: string; description: string }[];
  response: z.ZodType;
  tag: string;
};

/** Every public route. A test asserts this list matches the routes the app serves. */
export const ROUTES: Route[] = [
  { path: "/v1/health", summary: "Health of the database and data", response: HealthSchema, tag: "system" },
  {
    path: "/v1/sources",
    summary: "Provenance and licence status of every source",
    response: SourcesResponse,
    tag: "system",
  },
  {
    path: "/v1/datasets",
    summary: "Data freshness: latest applied import per dataset",
    response: DatasetsResponse,
    tag: "system",
  },
  {
    path: "/v1/quran/editions",
    summary: "Editions displayable under the licence policy",
    response: z.object({ data: z.array(z.unknown()) }),
    tag: "quran",
  },
  { path: "/v1/quran/surahs", summary: "The 114 surahs", response: SurahListResponse, tag: "quran" },
  {
    path: "/v1/quran/surahs/{n}",
    summary: "A surah with its verses",
    query: EditionsQuerySchema,
    pathParams: [{ name: "n", description: "1-114" }],
    response: SurahDetailResponse,
    tag: "quran",
  },
  {
    path: "/v1/quran/verses/{key}",
    summary: "One verse",
    query: EditionsQuerySchema,
    pathParams: [{ name: "key", description: "surah:ayah, e.g. 2:255" }],
    response: AyahListResponse,
    tag: "quran",
  },
  {
    path: "/v1/quran/pages/{n}",
    summary: "Verses on a mushaf page",
    query: EditionsQuerySchema,
    pathParams: [{ name: "n", description: "1-604" }],
    response: AyahListResponse,
    tag: "quran",
  },
  {
    path: "/v1/quran/juz/{n}",
    summary: "Verses in a juz",
    query: EditionsQuerySchema,
    pathParams: [{ name: "n", description: "1-30" }],
    response: AyahListResponse,
    tag: "quran",
  },
  {
    path: "/v1/quran/hizb/{n}",
    summary: "Verses in a hizb",
    query: EditionsQuerySchema,
    pathParams: [{ name: "n", description: "1-60" }],
    response: AyahListResponse,
    tag: "quran",
  },
  {
    path: "/v1/reciters",
    summary: "Reciter directory (filter, paginate)",
    query: ReciterListQuerySchema,
    response: ReciterListResponse,
    tag: "audio",
  },
  {
    path: "/v1/reciters/{id}",
    summary: "Reciter with recitations",
    pathParams: [{ name: "id", description: "reciter id" }],
    response: ReciterDetailResponse,
    tag: "audio",
  },
  { path: "/v1/riwayat", summary: "Riwayat with recitation counts", response: RiwayatResponse, tag: "audio" },
  {
    path: "/v1/search",
    summary: "Quran search (Arabic with/without tashkeel, English); facets and sort",
    query: SearchQuerySchema,
    response: SearchResponse,
    tag: "search",
  },
  {
    path: "/v1/search/suggest",
    summary: "Typo-tolerant name suggestions (surahs, reciters)",
    query: SuggestQuerySchema,
    response: SuggestResponse,
    tag: "search",
  },
  {
    path: "/v1/knowledge/entity",
    summary: "Entity identity and its references",
    query: EntityIdQuerySchema,
    response: EntityResponse,
    tag: "knowledge",
  },
  {
    path: "/v1/knowledge/relations",
    summary: "Typed relations of an entity, each with its basis",
    query: RelationsQuerySchema,
    response: RelationsResponse,
    tag: "knowledge",
  },
  {
    path: "/v1/knowledge/paths",
    summary: "Shortest knowledge paths between two entities",
    query: PathsQuerySchema,
    response: PathsResponse,
    tag: "knowledge",
  },
];

const toSchema = (s: z.ZodType, io: "input" | "output") => z.toJSONSchema(s, { io, unrepresentable: "any" });

/** OpenAPI 3.1 document generated from the same Zod contracts the API and tests use. */
export function openApiDocument(version: string) {
  const problem = { "application/problem+json": { schema: toSchema(ProblemSchema, "output") } };
  return {
    openapi: "3.1.0",
    info: {
      title: "Kunuz al-Mihrab API",
      version,
      description:
        "Public read-only API. Content whose source licence is not verified returns 451 in production. Automated checks verify structure, never religious authenticity.",
    },
    paths: Object.fromEntries(
      ROUTES.map((r) => {
        const query = r.query
          ? (toSchema(r.query, "input") as { properties?: Record<string, unknown>; required?: string[] })
          : null;
        const parameters = [
          ...(r.pathParams ?? []).map((p) => ({
            name: p.name,
            in: "path",
            required: true,
            description: p.description,
            schema: { type: "string" },
          })),
          ...Object.entries(query?.properties ?? {}).map(([name, schema]) => ({
            name,
            in: "query",
            required: query?.required?.includes(name) ?? false,
            schema,
          })),
        ];
        return [
          r.path,
          {
            get: {
              tags: [r.tag],
              summary: r.summary,
              parameters,
              responses: {
                "200": {
                  description: "OK",
                  content: { "application/json": { schema: toSchema(r.response, "output") } },
                },
                "400": { description: "Invalid parameters", content: problem },
                "404": { description: "Not found", content: problem },
                "429": { description: "Rate limited", content: problem },
                "451": { description: "Unavailable until the source licence is verified", content: problem },
              },
            },
          },
        ];
      }),
    ),
  };
}
