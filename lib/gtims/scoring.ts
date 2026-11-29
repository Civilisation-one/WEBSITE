import type { Horizon, ThreatRecord, ProbabilityEstimate, Interval } from "./types";

/**
 * The risk vector R = (P, I, E, V, C, T). It is kept as a vector.
 * Any collapse to one number is a named method with visible inputs.
 */
export interface RiskVector {
  threatId: string;
  horizon: Horizon;
  P: Interval | null;              // probability over horizon
  I: { deaths?: Interval; economicLossUsd?: Interval };
  E: number | null;                // exposed population
  V: Interval;                     // vulnerability 0–1
  C: number;                       // evidential confidence 0–1
  T: number;                       // temporal urgency 0–1 (derived from horizon)
  irreversible: boolean;
}

const URGENCY: Record<Horizon, number> = { "24h": 1, "1y": 0.8, "5y": 0.6, "10y": 0.4, "30y": 0.2 };

/** Preference order when several kinds exist for one horizon. Perception is never eligible. */
const KIND_PRIORITY: ProbabilityEstimate["kind"][] = ["statistical", "model", "intelligence", "expert"];

/**
 * By default only "verified" estimates are eligible: they alone set levels and ranks.
 * Pass { includeAdvisory: true } to fetch the best advisory estimate for display.
 */
export function pickProbability(
  r: ThreatRecord, h: Horizon, opts: { standing?: ProbabilityEstimate["standing"] } = {},
): ProbabilityEstimate | null {
  const standing = opts.standing ?? "verified";
  const cands = r.probabilities.filter((p) => p.horizon === h && p.standing === standing);
  for (const k of KIND_PRIORITY) {
    const hit = cands.find((p) => p.kind === k);
    if (hit) return hit;
  }
  return null;
}

export function riskVector(r: ThreatRecord, h: Horizon): RiskVector {
  const p = pickProbability(r, h);
  return {
    threatId: r.id,
    horizon: h,
    P: p ? { low: p.low, mid: p.mid, high: p.high } : null,
    I: { deaths: r.impact.deaths, economicLossUsd: r.impact.economicLossUsd },
    E: r.exposure.population ?? null,
    V: r.vulnerability.value,
    C: r.confidence,
    T: URGENCY[h],
    irreversible: r.impact.irreversible,
  };
}

/**
 * Method "EXPECTED-HARM-1": expected deaths over the horizon,
 * E[deaths] = P × deaths, as an interval (low×low … high×high).
 * Impact already counts realised harm, so exposure and vulnerability are
 * NOT multiplied in again (that would double-count); they stay visible in the vector.
 * Returns null when inputs are missing — the UI should show ⚪, not zero.
 */
export function expectedDeaths(v: RiskVector): Interval | null {
  if (!v.P || !v.I.deaths) return null;
  const d = v.I.deaths;
  return { low: v.P.low * d.low, mid: v.P.mid * d.mid, high: v.P.high * d.high };
}

export interface PriorityEntry {
  threatId: string;
  method: "EXPECTED-HARM-1";
  expectedDeaths: Interval | null;
  /** Catastrophic-floor rule: low-probability, irreversible threats are never ranked out of view. */
  catastrophicFloor: boolean;
  confidence: number;
  reason: string;
}

/**
 * Ranking rules (in order):
 * 1. Irreversible threats with any non-zero upper probability are pinned (catastrophic floor).
 * 2. Then by upper bound of expected deaths (precautionary: rank on what could plausibly be true).
 * 3. Threats lacking inputs are listed last as "insufficient evidence", never dropped.
 */
export function prioritise(records: ThreatRecord[], h: Horizon): PriorityEntry[] {
  const entries: PriorityEntry[] = records.map((r) => {
    const v = riskVector(r, h);
    const ed = expectedDeaths(v);
    const floor = v.irreversible && !!v.P && v.P.high > 0;
    return {
      threatId: r.id,
      method: "EXPECTED-HARM-1",
      expectedDeaths: ed,
      catastrophicFloor: floor,
      confidence: v.C,
      reason: floor
        ? "pinned: irreversible outcome with non-zero plausible probability"
        : ed ? "ranked by upper expected deaths" : "insufficient evidence for expected-harm ranking",
    };
  });
  const rank = (e: PriorityEntry) => (e.catastrophicFloor ? 0 : e.expectedDeaths ? 1 : 2);
  return entries.sort((a, b) =>
    rank(a) - rank(b) || (b.expectedDeaths?.high ?? 0) - (a.expectedDeaths?.high ?? 0) || a.threatId.localeCompare(b.threatId),
  );
}
