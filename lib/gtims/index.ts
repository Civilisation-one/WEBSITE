export * from "./types";
export * from "./validate";
export * from "./scoring";
export * from "./levels";
export * from "./calibration";
export * from "./graph";
export * from "./revisions";
export * from "./admission";

import type { Horizon, ThreatRecord } from "./types";
import { validateThreat, type ValidationIssue } from "./validate";
import { riskVector, prioritise, pickProbability, type RiskVector, type PriorityEntry } from "./scoring";
import type { ProbabilityEstimate } from "./types";
import { assignLevel, LEVEL_DISPLAY, type LevelResult, type ThresholdSet } from "./levels";
import { buildGraph, multipliers } from "./graph";

/** One row of the dashboard. Everything the display needs, nothing merged silently. */
export interface DashboardRow {
  id: string;
  title: string;
  category: ThreatRecord["category"];
  level: LevelResult & { emoji: string; label: string };
  trend: ThreatRecord["trend"];
  confidence: number;
  vector: RiskVector;
  priority: PriorityEntry;
  rank: number;
  /** Best advisory estimate for this horizon, shown labelled; never drives level or rank. */
  advisory: ProbabilityEstimate | null;
  /** Perception kept apart from probability, with its metric named. */
  perception: ThreatRecord["perception"];
  evidenceGaps: ValidationIssue[];
  updatedAt: string;
}

export interface DashboardModel {
  horizon: Horizon;
  generatedAt: string;
  rows: DashboardRow[];
  /** Records that failed validation are withheld, but listed so nothing is suppressed silently. */
  withheld: { id: string; errors: ValidationIssue[] }[];
  multipliers: { id: string; reach: number; outStrength: number }[];
}

export function buildDashboard(records: ThreatRecord[], thresholds: ThresholdSet[], horizon: Horizon): DashboardModel {
  const checked = records.map((r) => ({ r, issues: validateThreat(r) }));
  const ok = checked.filter((c) => c.issues.every((i) => i.severity !== "error"));
  const withheld = checked
    .filter((c) => c.issues.some((i) => i.severity === "error"))
    .map((c) => ({ id: c.r.id, errors: c.issues.filter((i) => i.severity === "error") }));

  const pubRecords = ok.map((c) => c.r);
  const order = prioritise(pubRecords, horizon);
  const rankOf = new Map(order.map((p, i) => [p.threatId, i + 1]));
  const prioOf = new Map(order.map((p) => [p.threatId, p]));

  const rows: DashboardRow[] = ok
    .map(({ r, issues }) => {
      const lvl = assignLevel(r, horizon, thresholds);
      return {
        id: r.id,
        title: r.title,
        category: r.category,
        level: { ...lvl, ...LEVEL_DISPLAY[lvl.level] },
        trend: r.trend,
        confidence: r.confidence,
        vector: riskVector(r, horizon),
        priority: prioOf.get(r.id)!,
        rank: rankOf.get(r.id)!,
        advisory: pickProbability(r, horizon, { standing: "advisory" }),
        perception: r.perception,
        evidenceGaps: issues.filter((i) => i.severity === "warning"),
        updatedAt: r.updatedAt,
      };
    })
    .sort((a, b) => a.rank - b.rank);

  const edges = buildGraph(pubRecords);
  return {
    horizon,
    generatedAt: new Date().toISOString(),
    rows,
    withheld,
    multipliers: multipliers(edges, pubRecords.map((r) => r.id)).filter((m) => m.reach > 0),
  };
}
