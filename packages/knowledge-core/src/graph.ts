import type { Predicate } from "./predicates";

export interface Edge {
  subjectId: string;
  predicate: Predicate;
  objectId: string;
  /** "source" / "editorial" for stored edges; "structural" for edges derived from domain data. */
  basis: "source" | "editorial" | "structural";
}

/** Supplies the edges touching an entity (both directions). Implemented by the database layer. */
export interface EdgeProvider {
  edgesOf(entityId: string): Promise<Edge[]>;
}

export interface KnowledgePath {
  /** Entity ids from start to target. */
  nodes: string[];
  edges: Edge[];
}

/**
 * Breadth-first search for the shortest paths between two entities, following edges in
 * either direction, up to `maxDepth` hops. Bounded by `maxVisited` to protect the API.
 */
export async function findPaths(
  provider: EdgeProvider,
  from: string,
  to: string,
  opts: { maxDepth?: number; maxVisited?: number; maxPaths?: number } = {},
): Promise<KnowledgePath[]> {
  const maxDepth = Math.min(opts.maxDepth ?? 3, 4);
  const maxVisited = opts.maxVisited ?? 2000;
  const maxPaths = opts.maxPaths ?? 5;
  if (from === to) return [{ nodes: [from], edges: [] }];
  let frontier: KnowledgePath[] = [{ nodes: [from], edges: [] }];
  const seen = new Set([from]);
  const found: KnowledgePath[] = [];
  for (let depth = 0; depth < maxDepth && frontier.length > 0 && found.length === 0; depth++) {
    const next: KnowledgePath[] = [];
    for (const path of frontier) {
      const tip = path.nodes[path.nodes.length - 1] as string;
      for (const e of await provider.edgesOf(tip)) {
        const other = e.subjectId === tip ? e.objectId : e.subjectId;
        if (path.nodes.includes(other)) continue;
        const extended = { nodes: [...path.nodes, other], edges: [...path.edges, e] };
        if (other === to) {
          found.push(extended);
          if (found.length >= maxPaths) return found;
        } else if (!seen.has(other)) {
          seen.add(other);
          if (seen.size > maxVisited) return found;
          next.push(extended);
        }
      }
    }
    frontier = next;
  }
  return found;
}
