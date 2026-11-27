import type { Horizon, ThreatCategory, ThreatRecord } from "./types";
import { pickProbability } from "./scoring";

export type Level = "managed" | "elevated" | "high" | "critical" | "insufficient";

export const LEVEL_DISPLAY: Record<Level, { emoji: string; label: string }> = {
  managed: { emoji: "🟢", label: "Managed / declining" },
  elevated: { emoji: "🟡", label: "Elevated / watch" },
  high: { emoji: "🟠", label: "High / deteriorating" },
  critical: { emoji: "🔴", label: "Critical / imminent or active emergency" },
  insufficient: { emoji: "⚪", label: "Insufficient evidence" },
};

/**
 * Thresholds are pre-registered per category and versioned.
 * Changing them requires a new version id — never edit in place.
 */
export interface ThresholdSet {
  id: string;                  // e.g. "THR-NUC-v1"
  category: ThreatCategory;
  horizon: Horizon;
  /** Upper-bound probability cut-offs for elevated / high / critical. */
  elevated: number;
  high: number;
  critical: number;
  /** Minimum confidence needed to assign any level other than ⚪. */
  minConfidence: number;
  registeredAt: string;
  rationale: string;
}

export interface LevelResult {
  level: Level;
  thresholdId: string | null;
  basis: string;
}

export function assignLevel(r: ThreatRecord, h: Horizon, sets: ThresholdSet[]): LevelResult {
  const t = sets.find((s) => s.category === r.category && s.horizon === h);
  if (!t) return { level: "insufficient", thresholdId: null, basis: `no pre-registered threshold for ${r.category}/${h}` };
  if (r.confidence < t.minConfidence)
    return { level: "insufficient", thresholdId: t.id, basis: `confidence ${r.confidence} < ${t.minConfidence}` };
  const p = pickProbability(r, h);
  if (!p) {
    const adv = pickProbability(r, h, { standing: "advisory" });
    return {
      level: "insufficient",
      thresholdId: t.id,
      basis: adv ? `only advisory estimates for ${h} — awaiting independent verification` : `no eligible probability for ${h}`,
    };
  }

  const x = p.high;
  let level: Level =
    x >= t.critical ? "critical" : x >= t.high ? "high" : x >= t.elevated ? "elevated" : "managed";
  // A deteriorating trend cannot display as managed.
  if (level === "managed" && r.trend === "deteriorating") level = "elevated";
  return { level, thresholdId: t.id, basis: `upper P(${h})=${x} (${p.kind}) vs ${t.id}; trend ${r.trend}` };
}
