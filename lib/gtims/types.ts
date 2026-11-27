/**
 * GTIMS-001 — Civilisation.One Global Threat Intelligence & Measurement Standard
 * Data contract. This file is the single source of truth for record shape.
 */

export const GTIMS_VERSION = "GTIMS-001/0.1.0" as const;

export type ThreatCategory =
  | "geopolitical"
  | "nuclear"
  | "biological"
  | "environmental"
  | "technological"
  | "economic"
  | "societal"
  | "natural_hazard"
  | "infrastructure"
  | "existential";

/** Horizons are fixed so probabilities are always comparable. */
export type Horizon = "24h" | "1y" | "5y" | "10y" | "30y";
export const HORIZONS: readonly Horizon[] = ["24h", "1y", "5y", "10y", "30y"];

/**
 * The six measurement layers. They are NEVER merged into one number
 * without an explicit, named method (see scoring.ts).
 */
export type MeasurementKind =
  | "observed"      // measured events / physical data
  | "statistical"   // probability calculated from data + models
  | "expert"        // specialist judgement
  | "perception"    // public or stakeholder sentiment (e.g. surveys)
  | "intelligence"  // attributed assessment, with source limits
  | "model";        // output of a mathematical / computational model

export type Trend = "improving" | "stable" | "deteriorating" | "unknown";

/** A probability is always an interval over a stated horizon. */
export interface ProbabilityEstimate {
  horizon: Horizon;
  /** Lower / central / upper, each in [0,1], low <= mid <= high. */
  low: number;
  mid: number;
  high: number;
  kind: Exclude<MeasurementKind, "perception" | "observed">;
  /**
   * Set by the civ-intelligence-layer GTIMS-001 admission gate.
   * "advisory" estimates are displayed and labelled but never set a level or rank.
   * "verified" needs an uncontested IEV-001 supported/established classification.
   */
  standing: "advisory" | "verified";
  /** True only when an RPH-001 evaluation backs the calibration claim. */
  calibrated: boolean;
  method: string;          // how it was produced
  sourceIds: string[];
  issuedAt: string;        // ISO-8601
  /** RPH-001 forecast id, so the estimate is scored when its horizon closes. */
  forecastId?: string;
  /** "gtims-adm:<proposal sha256>" from the admission decision. */
  admissionRef?: string;
}

/** Impact in real units, so P × impact is meaningful. */
export interface ImpactEstimate {
  deaths?: Interval;
  economicLossUsd?: Interval;
  /** 0–1 share of global system function disrupted (documented method required). */
  systemicDisruption?: Interval;
  environmentalDamage?: string; // qualitative until a unit is standardised
  /** True if the outcome could permanently curtail recovery of civilisation. */
  irreversible: boolean;
}

export interface Interval { low: number; mid: number; high: number }

/** A perception measurement. Stored separately; never treated as probability. */
export interface PerceptionMeasurement {
  instrument: string;       // e.g. "UN Global Risk Report 2026 survey"
  wave: string;             // e.g. "2026-02-19..2026-04-24"
  metric: string;           // e.g. "importance rank", "share expecting impact ≤1y"
  value: number;
  unit: string;             // "rank", "share", ...
  sampleSize?: number;
  population: string;       // who was asked
  sourceIds: string[];
}

export interface ObservedIndicator {
  name: string;
  value: number;
  unit: string;
  observedAt: string;
  sourceIds: string[];
}

export type SourceTier =
  | "primary_data"        // instrument, registry, official dataset
  | "peer_reviewed"
  | "official_report"
  | "independent_verified"
  | "press"
  | "unverified";

export interface Source {
  id: string;
  title: string;
  url?: string;
  publisher: string;
  tier: SourceTier;
  retrievedAt: string;
  /** SHA-256 of the archived copy, so evidence is preserved even if the URL changes. */
  contentHash?: string;
}

export type DependencyRelation = "amplifies" | "triggers" | "dampens";

export interface Dependency {
  targetThreatId: string;
  relation: DependencyRelation;
  /** 0–1 strength, with evidence. */
  strength: number;
  sourceIds: string[];
}

export interface Counterevidence {
  claim: string;
  sourceIds: string[];
  addressed: boolean;
  response?: string;
}

/** The core record. Every threat must have one. */
export interface ThreatRecord {
  id: string;                       // e.g. "C1-THR-NUC-001"
  gtims: typeof GTIMS_VERSION;
  title: string;
  definition: string;               // precise hazard definition
  category: ThreatCategory;
  baseline: string;                 // what is happening now
  regions: string[];                // ISO-3166 or "GLOBAL"
  probabilities: ProbabilityEstimate[];
  impact: ImpactEstimate;
  exposure: { population?: number; description: string };
  /** 0–1, documented method. */
  vulnerability: { value: Interval; method: string };
  /** 0–1, actual mitigation + response capacity. */
  preparedness: { value: Interval; method: string };
  trend: Trend;
  /** 0–1 evidential confidence; separate from probability. */
  confidence: number;
  observed: ObservedIndicator[];
  perception: PerceptionMeasurement[];
  sources: Source[];
  dependencies: Dependency[];
  counterevidence: Counterevidence[];
  /** Content-safety flag: record holds outcomes/indicators only, never harmful technical detail. */
  infoHazardReviewed: boolean;
  updatedAt: string;
}
