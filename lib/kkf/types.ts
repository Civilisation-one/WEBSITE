/**
 * KKF-002: independent living-human and non-living-technology measurement.
 * The entity classes are intentionally disjoint. Institutions are contextual
 * actors, not biological subjects and not directly scored as human wisdom.
 */
export type EntityClass =
  | "LIVING_HUMAN"
  | "LIVING_NON_HUMAN"
  | "NON_LIVING_TECHNOLOGY"
  | "NON_LIVING_INFRASTRUCTURE"
  | "INSTITUTIONAL";

export type Axis = "KOWALSKI_M" | "KARDASHEV_K";
export type EvidenceGrade = "E0" | "E1" | "E2" | "E3" | "E4" | "E5";
export type AssessmentStatus = "ASSESSED" | "UNKNOWN" | "UNAVAILABLE" | "CONFLICT" | "NOT_APPLICABLE";

export const KOWALSKI_DOMAINS = [
  "COGNITION",
  "REASONING",
  "METACOGNITION",
  "EPISTEMIC_INTEGRITY",
  "SCIENTIFIC_LITERACY",
  "LEARNING_ADAPTABILITY",
  "DECISION_JUDGEMENT",
  "ETHICAL_REASONING",
  "COLLECTIVE_COORDINATION",
  "LONG_TERM_STEWARDSHIP",
] as const;
export type KowalskiDomain = (typeof KOWALSKI_DOMAINS)[number];

export const TECHNOLOGY_DOMAINS = [
  "ENERGY",
  "ARTIFICIAL_INTELLIGENCE",
  "COMPUTING",
  "ROBOTICS",
  "INFRASTRUCTURE",
  "AUTOMATION",
  "RESILIENCE",
] as const;
export type TechnologyDomain = (typeof TECHNOLOGY_DOMAINS)[number];

export interface EvidenceRecord {
  evidenceId: string;
  grade: EvidenceGrade;
  sourceRefs: string[];
  observedAt: string;
  method: string;
  confidence: number;
}

export interface KowalskiDomainMeasurement {
  domain: KowalskiDomain;
  value: number;
  status: "ASSESSED";
  evidence: EvidenceRecord[];
}

export interface KowalskiAssessment {
  assessmentId: string;
  entityId: string;
  entityClass: "LIVING_HUMAN";
  assessedAt: string;
  periodStart: string;
  periodEnd: string;
  measurements: KowalskiDomainMeasurement[];
  assessorId: string;
  independent: boolean;
}

export interface TechnologyCapabilityMeasurement {
  domain: TechnologyDomain;
  /** Domain-specific normalized capability value; not a Kardashev energy index. */
  value: number;
  scaleVersion: string;
  status: "ASSESSED";
  evidence: EvidenceRecord[];
}

export interface KardashevAssessment {
  assessmentId: string;
  entityId: string;
  entityClass: "NON_LIVING_TECHNOLOGY" | "NON_LIVING_INFRASTRUCTURE";
  assessedAt: string;
  periodStart: string;
  periodEnd: string;
  /** Actual average controlled power in watts, not theoretical potential. */
  controlledPowerWatts: number | null;
  capabilities: TechnologyCapabilityMeasurement[];
  assessorId: string;
  independent: boolean;
}

export interface DomainCoverage {
  assessed: number;
  expected: number;
  ratio: number;
}

export interface KowalskiResult {
  status: "COMPLETE" | "PARTIAL" | "UNAVAILABLE";
  score: number | null;
  coverage: DomainCoverage;
  domainScores: Partial<Record<KowalskiDomain, number>>;
  limitations: string[];
}

export interface KardashevResult {
  status: "PARTIAL" | "UNAVAILABLE";
  /** Classical energy index. Null when actual controlled power is absent. */
  energyIndex: number | null;
  rawEnergyIndex: number | null;
  controlledPowerWatts: number | null;
  capabilities: Partial<Record<TechnologyDomain, number>>;
  capabilityCoverage: DomainCoverage;
  /** Deliberately null until a separately versioned calibration is approved. */
  compositeTechnologyIndex: number | null;
  limitations: string[];
}

export type InteractionKind =
  | "CREATES"
  | "OPERATES"
  | "ASSISTS"
  | "DEPENDS_ON"
  | "INFLUENCES"
  | "GOVERNS"
  | "EXPOSES_TO_RISK"
  | "FEEDBACK";

export interface InteractionRecord {
  interactionId: string;
  livingEntityId: string;
  livingEntityClass: "LIVING_HUMAN" | "LIVING_NON_HUMAN";
  technologyEntityId: string;
  technologyEntityClass: "NON_LIVING_TECHNOLOGY" | "NON_LIVING_INFRASTRUCTURE";
  kind: InteractionKind;
  direction: "LIVING_TO_TECH" | "TECH_TO_LIVING" | "BIDIRECTIONAL";
  observedAt: string;
  evidence: EvidenceRecord[];
}

export interface AsymmetryResult {
  status: "CALCULATED" | "UNAVAILABLE";
  value: number | null;
  basis: "NORMALIZED_CALIBRATED_TECHNOLOGY_INDEX_MINUS_NORMALIZED_HUMAN_MATURITY";
  limitations: string[];
}
