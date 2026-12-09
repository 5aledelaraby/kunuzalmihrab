/** Regenerates docs/encyclopedia-taxonomy.md from packages/content/data/taxonomy.json. */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { taxonomy, type TaxonomyNode } from "@mihrab/content/taxonomy";

const status = { live: "✅ live", in_progress: "🟡 in progress", planned: "⏳ planned" } as const;
const lines: string[] = [
  "# Encyclopedia taxonomy",
  "",
  "Generated from `packages/content/data/taxonomy.json` by `pnpm docs:taxonomy` — edit the JSON, not this file.",
  "Structure only: no section publishes content before verification and review (docs/editorial-policy.md).",
  "",
];
const walk = (nodes: TaxonomyNode[], depth: number, prefix: string) => {
  for (const n of nodes) {
    const path = prefix ? `${prefix}/${n.slug}` : n.slug;
    if (depth === 0) lines.push(`## ${n.ar} — ${n.en}`, "", `\`${path}\` · ${status[n.status]}`, "");
    else lines.push(`${"  ".repeat(depth - 1)}- ${n.ar} — ${n.en} (\`${path}\`, ${status[n.status]})`);
    if (n.children) walk(n.children, depth + 1, path);
    if (depth === 0) lines.push("");
  }
};
walk(taxonomy.pillars, 0, "");
writeFileSync(
  resolve(import.meta.dirname, "../docs/encyclopedia-taxonomy.md"),
  lines.join("\n").replace(/\n{3,}/g, "\n\n") + "\n",
);
console.log(`Wrote taxonomy with ${taxonomy.pillars.length} pillars.`);
