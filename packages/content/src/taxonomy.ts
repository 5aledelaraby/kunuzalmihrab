import { z } from "zod";
import taxonomyData from "../data/taxonomy.json";

export const SECTION_STATUSES = ["live", "in_progress", "planned"] as const;
export type SectionStatus = (typeof SECTION_STATUSES)[number];

interface NodeShape {
  slug: string;
  ar: string;
  en: string;
  status: SectionStatus;
  href?: string;
  children?: NodeShape[];
}

export const TaxonomyNodeSchema: z.ZodType<NodeShape> = z.lazy(() =>
  z
    .object({
      slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
      ar: z.string().min(1),
      en: z.string().min(1),
      status: z.enum(SECTION_STATUSES),
      href: z.string().startsWith("/").optional(),
      children: z.array(TaxonomyNodeSchema).optional(),
    })
    .strict(),
);
export type TaxonomyNode = z.infer<typeof TaxonomyNodeSchema>;

export const TaxonomySchema = z.object({
  version: z.number().int().positive(),
  pillars: z.array(TaxonomyNodeSchema),
});

/** The knowledge taxonomy, validated on load. Edit data/taxonomy.json, not this file. */
export const taxonomy = TaxonomySchema.parse(taxonomyData);

export function flattenTaxonomy(
  nodes: TaxonomyNode[] = taxonomy.pillars,
  parent?: string,
): (TaxonomyNode & { path: string })[] {
  return nodes.flatMap((n) => {
    const path = parent ? `${parent}/${n.slug}` : n.slug;
    return [{ ...n, path }, ...flattenTaxonomy(n.children ?? [], path)];
  });
}
