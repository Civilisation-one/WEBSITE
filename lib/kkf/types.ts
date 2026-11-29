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
  /** Only ASSESSED values are scored; other statuses are excluded, never treated as neutral. */
  status: AssessmentStatus;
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
  /** Only ASSESSED values are scored; other statuses are excluded, never treated as neutral. */
  status: AssessmentStatus;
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

/** SEP-009: every published value carries provenance, time and version. */
export interface AssessmentProvenance {
  assessmentId: string;
  entityId: string;
  assessorId: string;
  assessedAt: string;
  periodStart: string;
  periodEnd: string;
  frameworkVersion: string;
}

export interface KowalskiResult {
  status: "COMPLETE" | "PARTIAL" | "UNAVAILABLE";
  score: number | null;
  coverage: DomainCoverage;
  domainScores: Partial<Record<KowalskiDomain, number>>;
  /** Weakest-domain evidence confidence; null when any assessed domain lacks evidence. */
  confidence: number | null;
  /** Domains whose submitted status was UNKNOWN, CONFLICT etc. They are excluded, never scored as neutral. */
  excludedDomains: KowalskiDomain[];
  provenance: AssessmentProvenance | null;
  limitations: string[];
}

export type PopulationAggregationMethod =
  | { kind: "UNWEIGHTED_MEAN" }
  | { kind: "WEIGHTED_MEAN"; weights: Record<string, number> };

/** 𝒜_H: a population record kept separate from the individual records it summarises. */
export interface KowalskiPopulationResult {
  status: "CALCULATED" | "UNAVAILABLE";
  populationId: string;
  method: PopulationAggregationMethod["kind"];
  score: number | null;
  standardDeviation: number | null;
  standardError: number | null;
  /** Normal-approximation 95% interval for the population mean, clipped to [0, 2]. */
  interval95: { low: number; high: number } | null;
  sampleSize: number;
  /** Declared size of the population being described, when known. */
  populationSize: number | null;
  sampleCoverage: number | null;
  excludedIndividuals: number;
  limitations: string[];
}

export interface KardashevResult {
  status: "PARTIAL" | "UNAVAILABLE";
  /** Classical energy index. Null when actual controlled power is absent. */
  energyIndex: number | null;
  rawEnergyIndex: number | null;
  controlledPowerWatts: number | null;
  capabilities: Partial<Record<TechnologyDomain, number>>;
  /**
   * 𝐊(t) in TECHNOLOGY_DOMAINS order. The ENERGY slot is the classical energy
   * index K_E; a submitted ENERGY capability value is reported in `capabilities` only.
   */
  componentVector: (number | null)[];
  capabilityCoverage: DomainCoverage;
  /** Deliberately null until a separately versioned calibration is approved. */
  compositeTechnologyIndex: number | null;
  confidence: number | null;
  excludedDomains: TechnologyDomain[];
  provenance: AssessmentProvenance | null;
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
  /** Signed effect size where measurable; null when only the relationship is evidenced. */
  magnitude?: number | null;
  confidence?: number | null;
}

export interface AsymmetryResult {
  status: "CALCULATED" | "UNAVAILABLE";
  value: number | null;
  /** The original K and M accompany A, as KKF-002 §6 requires. */
  technologyIndex: number | null;
  kowalskiM: number | null;
  normalizedTechnology: number | null;
  normalizedHuman: number | null;
  basis: "NORMALIZED_CALIBRATED_TECHNOLOGY_INDEX_MINUS_NORMALIZED_HUMAN_MATURITY";
  limitations: string[];
}
