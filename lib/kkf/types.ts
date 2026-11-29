export type EntityClass =
  | "LIVING_HUMAN"
  | "LIVING_NON_HUMAN"
  | "NON_LIVING_TECHNOLOGY"
  | "NON_LIVING_INFRASTRUCTURE"
  | "INSTITUTIONAL";

export type EvidenceGrade = "E0" | "E1" | "E2" | "E3" | "E4" | "E5";
export type AssessmentStatus =
  | "ASSESSED"
  | "UNKNOWN"
  | "UNAVAILABLE"
  | "CONFLICT"
  | "NOT_APPLICABLE";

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
  energyIndex: number | null;
  rawEnergyIndex: number | null;
  controlledPowerWatts: number | null;
  capabilities: Partial<Record<TechnologyDomain, number>>;
  capabilityCoverage: DomainCoverage;
  compositeTechnologyIndex: number | null;
  limitations: string[];
}

export interface AsymmetryResult {
  status: "CALCULATED" | "UNAVAILABLE";
  value: number | null;
  basis: "NORMALIZED_CALIBRATED_TECHNOLOGY_INDEX_MINUS_NORMALIZED_HUMAN_MATURITY";
  limitations: string[];
}
