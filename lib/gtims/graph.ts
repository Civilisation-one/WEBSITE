import type { ThreatRecord, DependencyRelation } from "./types";

export interface Edge { from: string; to: string; relation: DependencyRelation; strength: number }

export function buildGraph(records: ThreatRecord[]): Edge[] {
  const ids = new Set(records.map((r) => r.id));
  return records.flatMap((r) =>
    r.dependencies
      .filter((d) => ids.has(d.targetThreatId))
      .map((d) => ({ from: r.id, to: d.targetThreatId, relation: d.relation, strength: d.strength })),
  );
}

export interface CascadePath { path: string[]; strength: number }

/**
 * Cascades from a trigger threat: every simple path along amplifies/triggers edges,
 * path strength = product of edge strengths. Cycle-safe. Paths weaker than
 * `minStrength` are pruned. This shows *structure*, not a probability.
 */
export function cascades(edges: Edge[], start: string, maxDepth = 4, minStrength = 0.05): CascadePath[] {
  const out: CascadePath[] = [];
  const adj = new Map<string, Edge[]>();
  for (const e of edges) if (e.relation !== "dampens") (adj.get(e.from) ?? adj.set(e.from, []).get(e.from)!).push(e);
  const walk = (node: string, path: string[], s: number) => {
    if (path.length > 1) out.push({ path, strength: s });
    if (path.length > maxDepth) return;
    for (const e of adj.get(node) ?? []) {
      if (path.includes(e.to)) continue;
      const ns = s * e.strength;
      if (ns >= minStrength) walk(e.to, [...path, e.to], ns);
    }
  };
  walk(start, [start], 1);
  return out.sort((a, b) => b.strength - a.strength);
}

/** Threats ranked by how many others they can reach — the "risk multipliers". */
export function multipliers(edges: Edge[], ids: string[]): { id: string; reach: number; outStrength: number }[] {
  return ids
    .map((id) => {
      const c = cascades(edges, id);
      return { id, reach: new Set(c.map((p) => p.path.at(-1))).size, outStrength: c.reduce((s, p) => s + p.strength, 0) };
    })
    .sort((a, b) => b.reach - a.reach || b.outStrength - a.outStrength);
}
