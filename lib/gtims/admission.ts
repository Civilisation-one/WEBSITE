/**
 * Bridge from the civ-intelligence-layer GTIMS-001 admission gate
 * (contracts/src/gtims-001.ts) to this module's records.
 *
 * The website never decides standing itself: it only accepts estimates the gate
 * allowed, and copies standing/calibration exactly as the gate set them.
 * Shapes are mirrored structurally; the gate's conformance vectors
 * (contracts/fixtures/gtims-001/vectors.json) are the cross-repo check.
 */
import type { Horizon, ProbabilityEstimate, ThreatRecord } from "./types";
import { HORIZONS } from "./types";

export const GTIMS_ADMISSION_SCHEMA = "c1.gtims.admission.v1" as const;

export interface GtimsPublishedEstimate {
  horizon: Horizon;
  low: number; mid: number; high: number;
  kind: "statistical" | "model" | "intelligence" | "expert";
  standing: "advisory" | "verified";
  calibrated: boolean;
  method: string;
  sourceIds: string[];
  issuedAt: string;
  forecastId: string;
  admissionRef: string;
}

export interface GtimsAdmission {
  schemaVersion: typeof GTIMS_ADMISSION_SCHEMA;
  policyVersion: string;
  proposalId: string;
  threatId: string;
  proposalSha256: string;
  outcome: "allow" | "deny" | "defer";
  reasonCodes: string[];
  estimate?: GtimsPublishedEstimate;
  decidedAt: string;
}

export type AdmissionResult =
  | { ok: true; estimate: ProbabilityEstimate }
  | { ok: false; reason: string };

/** Fails closed: anything not explicitly allowed and well-formed is rejected. */
export function estimateFromAdmission(a: GtimsAdmission): AdmissionResult {
  if (a?.schemaVersion !== GTIMS_ADMISSION_SCHEMA) return { ok: false, reason: "unknown admission schema" };
  if (a.outcome !== "allow") return { ok: false, reason: `gate outcome ${a.outcome}: ${a.reasonCodes.join(", ")}` };
  const e = a.estimate;
  if (!e) return { ok: false, reason: "allowed admission without estimate" };
  if (!HORIZONS.includes(e.horizon)) return { ok: false, reason: `invalid horizon ${e.horizon}` };
  if (e.admissionRef !== `gtims-adm:${a.proposalSha256}`) return { ok: false, reason: "admission reference does not match proposal hash" };
  return {
    ok: true,
    estimate: {
      horizon: e.horizon, low: e.low, mid: e.mid, high: e.high, kind: e.kind,
      standing: e.standing, calibrated: e.calibrated, method: e.method,
      sourceIds: [...e.sourceIds], issuedAt: e.issuedAt,
      forecastId: e.forecastId, admissionRef: e.admissionRef,
    },
  };
}

/**
 * Adds an admitted estimate to a record. A newer estimate for the same
 * horizon/kind/standing supersedes the older one (record the revision with
 * appendRevision). Returns a new record; the input is not mutated.
 */
export function applyAdmission(r: ThreatRecord, a: GtimsAdmission): { record: ThreatRecord; applied: boolean; reason?: string } {
  if (a.threatId !== r.id) return { record: r, applied: false, reason: "admission is for another threat" };
  const res = estimateFromAdmission(a);
  if (!res.ok) return { record: r, applied: false, reason: res.reason };
  const n = res.estimate;
  const prev = r.probabilities.find((p) => p.horizon === n.horizon && p.kind === n.kind && p.standing === n.standing);
  if (prev && Date.parse(prev.issuedAt) > Date.parse(n.issuedAt)) return { record: r, applied: false, reason: "older than current estimate" };
  const probabilities = [...r.probabilities.filter((p) => p !== prev), n];
  return { record: { ...r, probabilities, updatedAt: a.decidedAt }, applied: true };
}
