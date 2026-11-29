import {
  KOWALSKI_DOMAINS,
  TECHNOLOGY_DOMAINS,
  type AssessmentProvenance,
  type AsymmetryResult,
  type EvidenceRecord,
  type InteractionRecord,
  type KardashevAssessment,
  type KardashevResult,
  type KowalskiAssessment,
  type KowalskiDomain,
  type KowalskiPopulationResult,
  type KowalskiResult,
  type PopulationAggregationMethod,
  type TechnologyDomain,
} from "./types";
import { PARAMETERS } from "./parameters";

export const KKF_VERSION = "KKF-002";
// Scoring parameters live in config/civscore-parameters.json.
export const KOWALSKI_EMPIRICAL_MAX = PARAMETERS.kowalski.empiricalMax;
export const DISPLAY_MAX = PARAMETERS.kardashev.displayMax;
export const MINIMUM_KOWALSKI_COVERAGE = PARAMETERS.kowalski.minimumDomainCoverage;
/** Fewer complete individual records than this cannot describe a population. */
export const MINIMUM_POPULATION_SAMPLE = PARAMETERS.population.minimumSample;

const INTERACTION_KINDS = new Set<InteractionRecord["kind"]>([
  "CREATES", "OPERATES", "ASSISTS", "DEPENDS_ON", "INFLUENCES", "GOVERNS", "EXPOSES_TO_RISK", "FEEDBACK",
]);
const INTERACTION_DIRECTIONS = new Set<InteractionRecord["direction"]>([
  "LIVING_TO_TECH", "TECH_TO_LIVING", "BIDIRECTIONAL",
]);

function isFiniteInRange(value: number, min: number, max: number): boolean {
  return Number.isFinite(value) && value >= min && value <= max;
}

function parseTime(value: string, field: string): number {
  const time = typeof value === "string" ? Date.parse(value) : Number.NaN;
  if (Number.isNaN(time)) throw new TypeError(`${field} must be an ISO-8601 timestamp`);
  return time;
}

function validateEvidence(evidence: EvidenceRecord[], context: string): void {
  for (const record of evidence) {
    if (!isFiniteInRange(record.confidence, 0, 1)) {
      throw new RangeError(`Evidence confidence for ${context} must be between 0 and 1`);
    }
    parseTime(record.observedAt, `Evidence observedAt for ${context}`);
  }
}

/** Mean confidence of a measurement's evidence; null when it has none. */
function evidenceConfidence(evidence: EvidenceRecord[]): number | null {
  if (!evidence.length) return null;
  return evidence.reduce((sum, record) => sum + record.confidence, 0) / evidence.length;
}

/**
 * A value is only as trustworthy as its weakest evidenced component, so the
 * minimum is used. Any unevidenced component makes the overall confidence unknown.
 */
function weakestConfidence(values: (number | null)[]): number | null {
  if (!values.length || values.some((value) => value === null)) return null;
  return Math.min(...(values as number[]));
}

/** SEP-009 and SEP-010: provenance must be complete and the subject cannot assess itself. */
function admitAssessment(
  assessment: KowalskiAssessment | KardashevAssessment,
): AssessmentProvenance {
  if (assessment.independent !== true) {
    throw new TypeError("KKF assessments require independent assessment");
  }
  if (!assessment.assessorId || assessment.assessorId === assessment.entityId) {
    throw new TypeError("An entity cannot assess or assign its own KKF score");
  }
  const start = parseTime(assessment.periodStart, "periodStart");
  const end = parseTime(assessment.periodEnd, "periodEnd");
  const assessed = parseTime(assessment.assessedAt, "assessedAt");
  if (start > end) throw new RangeError("periodStart must not be after periodEnd");
  if (assessed < end) throw new RangeError("assessedAt must not precede the end of the assessed period");
  return {
    assessmentId: assessment.assessmentId,
    entityId: assessment.entityId,
    assessorId: assessment.assessorId,
    assessedAt: assessment.assessedAt,
    periodStart: assessment.periodStart,
    periodEnd: assessment.periodEnd,
    frameworkVersion: KKF_VERSION,
  };
}

export function calculateEnergyIndex(controlledPowerWatts: number): number {
  if (!Number.isFinite(controlledPowerWatts) || controlledPowerWatts <= 0) {
    throw new RangeError("controlledPowerWatts must be a finite positive number");
  }
  // Classical continuous Kardashev extension: K=0 at 10^6 W, +1 per 10^10 W by default.
  // Do not clamp the raw result: retain out-of-display-range measurements.
  const { zeroPointLog10Watts, log10WattsPerUnit } = PARAMETERS.kardashev;
  return (Math.log10(controlledPowerWatts) - zeroPointLog10Watts) / log10WattsPerUnit;
}

/** Mean hours in a calendar year (365.25 days by default). */
export const HOURS_PER_YEAR = PARAMETERS.kardashev.hoursPerYear;

/** Converts annual energy use in TWh to average power in watts. */
export function annualEnergyToWatts(terawattHoursPerYear: number): number {
  if (!Number.isFinite(terawattHoursPerYear) || terawattHoursPerYear <= 0) {
    throw new RangeError("Annual energy must be a finite positive number of TWh");
  }
  return (terawattHoursPerYear * 1e12) / HOURS_PER_YEAR;
}

export function classifyKowalskiM(score: number): string {
  if (!isFiniteInRange(score, 0, KOWALSKI_EMPIRICAL_MAX)) {
    throw new RangeError(`Kowalski M must be between 0 and ${KOWALSKI_EMPIRICAL_MAX} in the empirical model`);
  }
  const bands = PARAMETERS.kowalski.bands;
  // Each band includes its lower bound; the top band also includes the maximum.
  return (bands.find((band) => score < band.max) ?? bands[bands.length - 1]).id;
}

export function calculateKowalski(
  assessment: KowalskiAssessment | null,
): KowalskiResult {
  if (!assessment) {
    return {
      status: "UNAVAILABLE",
      score: null,
      coverage: { assessed: 0, expected: KOWALSKI_DOMAINS.length, ratio: 0 },
      domainScores: {},
      confidence: null,
      excludedDomains: [],
      provenance: null,
      limitations: ["No verified human assessment dataset is connected."],
    };
  }
  if (assessment.entityClass !== "LIVING_HUMAN") {
    throw new TypeError("Kowalski M accepts LIVING_HUMAN assessments only");
  }
  const provenance = admitAssessment(assessment);
  const byDomain = new Map<KowalskiDomain, number>();
  const confidences = new Map<KowalskiDomain, number | null>();
  const seen = new Set<KowalskiDomain>();
  const excludedDomains: KowalskiDomain[] = [];
  for (const measurement of assessment.measurements) {
    if (!KOWALSKI_DOMAINS.includes(measurement.domain)) {
      throw new TypeError(`Unsupported Kowalski domain: ${measurement.domain}`);
    }
    if (seen.has(measurement.domain)) {
      throw new TypeError(`Duplicate Kowalski domain: ${measurement.domain}`);
    }
    seen.add(measurement.domain);
    // SEP-007: unknown, conflicting or unavailable values are absent, not zero or neutral.
    if (measurement.status !== "ASSESSED") {
      excludedDomains.push(measurement.domain);
      continue;
    }
    if (!isFiniteInRange(measurement.value, 0, KOWALSKI_EMPIRICAL_MAX)) {
      throw new RangeError(`Invalid M value for ${measurement.domain}`);
    }
    validateEvidence(measurement.evidence, measurement.domain);
    byDomain.set(measurement.domain, measurement.value);
    confidences.set(measurement.domain, evidenceConfidence(measurement.evidence));
  }
  const assessed = byDomain.size;
  const ratio = assessed / KOWALSKI_DOMAINS.length;
  const complete = ratio >= MINIMUM_KOWALSKI_COVERAGE;
  const domainScores = Object.fromEntries(byDomain) as KowalskiResult["domainScores"];
  const confidence = weakestConfidence([...confidences.values()]);
  // A partial mean is intentionally not promoted to a comparable M score.
  const score = complete
    ? KOWALSKI_DOMAINS.reduce((sum, domain) => sum + (byDomain.get(domain) ?? 0), 0) /
      KOWALSKI_DOMAINS.length
    : null;
  const limitations = complete
    ? ["Equal domain weights are a provisional baseline, not empirically validated."]
    : ["Incomplete domain coverage: no aggregate M score is published."];
  if (excludedDomains.length) {
    limitations.push(`Excluded non-assessed domains: ${excludedDomains.join(", ")}.`);
  }
  if (assessed && confidence === null) {
    limitations.push("At least one assessed domain has no evidence record; confidence is unknown.");
  }
  return {
    status: complete ? "COMPLETE" : assessed > 0 ? "PARTIAL" : "UNAVAILABLE",
    score,
    coverage: { assessed, expected: KOWALSKI_DOMAINS.length, ratio },
    domainScores,
    confidence,
    excludedDomains,
    provenance,
    limitations,
  };
}

/**
 * 𝒜_H: aggregates complete individual M results into a separate population
 * record. Individual records are not modified, and the population value does
 * not imply that any individual holds it.
 */
export function aggregateKowalskiPopulation(
  populationId: string,
  individuals: KowalskiResult[],
  method: PopulationAggregationMethod = { kind: "UNWEIGHTED_MEAN" },
  populationSize: number | null = null,
): KowalskiPopulationResult {
  if (populationSize !== null && (!Number.isInteger(populationSize) || populationSize < 1)) {
    throw new RangeError("populationSize must be a positive integer when declared");
  }
  const seen = new Set<string>();
  const admitted: { entityId: string; score: number }[] = [];
  for (const result of individuals) {
    if (result.status !== "COMPLETE" || result.score === null || !result.provenance) continue;
    if (seen.has(result.provenance.entityId)) {
      throw new TypeError(`Duplicate individual in population: ${result.provenance.entityId}`);
    }
    seen.add(result.provenance.entityId);
    admitted.push({ entityId: result.provenance.entityId, score: result.score });
  }
  const excludedIndividuals = individuals.length - admitted.length;
  const n = admitted.length;
  const unavailable = (reason: string): KowalskiPopulationResult => ({
    status: "UNAVAILABLE",
    populationId,
    method: method.kind,
    score: null,
    standardDeviation: null,
    standardError: null,
    interval95: null,
    sampleSize: n,
    populationSize,
    sampleCoverage: populationSize === null ? null : n / populationSize,
    excludedIndividuals,
    limitations: [reason],
  });
  if (n < MINIMUM_POPULATION_SAMPLE) {
    return unavailable(`At least ${MINIMUM_POPULATION_SAMPLE} complete individual M records are required.`);
  }
  if (populationSize !== null && n > populationSize) {
    throw new RangeError("Sample size exceeds the declared population size");
  }

  const weights = admitted.map(({ entityId }) => {
    if (method.kind === "UNWEIGHTED_MEAN") return 1;
    const weight = method.weights[entityId];
    if (weight === undefined || !Number.isFinite(weight) || weight < 0) {
      throw new RangeError(`Missing or invalid population weight for ${entityId}`);
    }
    return weight;
  });
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  if (totalWeight <= 0) return unavailable("Population weights sum to zero.");

  const mean = admitted.reduce((sum, item, index) => sum + item.score * weights[index], 0) / totalWeight;
  // Reliability-weighted variance with a small-sample correction; equals the
  // ordinary sample variance when all weights are 1.
  const sumSquaredWeights = weights.reduce((sum, weight) => sum + weight * weight, 0);
  const effectiveN = (totalWeight * totalWeight) / sumSquaredWeights;
  if (effectiveN <= 1) return unavailable("Weights leave an effective sample of one; spread is undefined.");
  const weightedSquares = admitted.reduce(
    (sum, item, index) => sum + weights[index] * (item.score - mean) ** 2, 0,
  );
  const variance = weightedSquares / (totalWeight - sumSquaredWeights / totalWeight);
  const standardDeviation = Math.sqrt(variance);
  // Finite-population correction when the sampled share of the population is declared.
  const fpc = populationSize !== null && populationSize > 1
    ? Math.sqrt((populationSize - n) / (populationSize - 1))
    : 1;
  const standardError = (standardDeviation / Math.sqrt(effectiveN)) * fpc;
  const margin = PARAMETERS.population.intervalZ * standardError;

  const limitations = [
    "Population M describes the declared sample, not any individual within it.",
    "The 95% interval uses a normal approximation and assumes a representative sample.",
  ];
  if (populationSize === null) {
    limitations.push("Population size is undeclared; sample coverage cannot be assessed.");
  }
  if (excludedIndividuals) {
    limitations.push(`${excludedIndividuals} incomplete or duplicate individual records were excluded.`);
  }
  return {
    status: "CALCULATED",
    populationId,
    method: method.kind,
    score: mean,
    standardDeviation,
    standardError,
    interval95: {
      low: Math.max(0, mean - margin),
      high: Math.min(KOWALSKI_EMPIRICAL_MAX, mean + margin),
    },
    sampleSize: n,
    populationSize,
    sampleCoverage: populationSize === null ? null : n / populationSize,
    excludedIndividuals,
    limitations,
  };
}

export function calculateKardashev(
  assessment: KardashevAssessment | null,
): KardashevResult {
  if (!assessment) {
    return {
      status: "UNAVAILABLE",
      energyIndex: null,
      rawEnergyIndex: null,
      controlledPowerWatts: null,
      capabilities: {},
      componentVector: TECHNOLOGY_DOMAINS.map(() => null),
      capabilityCoverage: { assessed: 0, expected: TECHNOLOGY_DOMAINS.length, ratio: 0 },
      compositeTechnologyIndex: null,
      confidence: null,
      excludedDomains: [],
      provenance: null,
      limitations: ["No verified technological assessment dataset is connected."],
    };
  }
  if (
    assessment.entityClass !== "NON_LIVING_TECHNOLOGY" &&
    assessment.entityClass !== "NON_LIVING_INFRASTRUCTURE"
  ) {
    throw new TypeError("K accepts non-living technology or infrastructure assessments only");
  }
  const provenance = admitAssessment(assessment);
  const capabilities = new Map<TechnologyDomain, number>();
  const confidences: (number | null)[] = [];
  const seen = new Set<TechnologyDomain>();
  const excludedDomains: TechnologyDomain[] = [];
  for (const item of assessment.capabilities) {
    if (!TECHNOLOGY_DOMAINS.includes(item.domain)) {
      throw new TypeError(`Unsupported technology domain: ${item.domain}`);
    }
    if (seen.has(item.domain)) {
      throw new TypeError(`Duplicate technology domain: ${item.domain}`);
    }
    seen.add(item.domain);
    if (item.status !== "ASSESSED") {
      excludedDomains.push(item.domain);
      continue;
    }
    if (!isFiniteInRange(item.value, 0, DISPLAY_MAX)) {
      throw new RangeError(`Invalid technology capability value for ${item.domain}`);
    }
    if (!item.scaleVersion) {
      throw new TypeError(`Technology capability ${item.domain} must declare its scale version`);
    }
    validateEvidence(item.evidence, item.domain);
    capabilities.set(item.domain, item.value);
    confidences.push(evidenceConfidence(item.evidence));
  }
  const rawEnergyIndex =
    assessment.controlledPowerWatts === null
      ? null
      : calculateEnergyIndex(assessment.controlledPowerWatts);
  const energyIndex =
    rawEnergyIndex === null ? null : Math.max(0, Math.min(DISPLAY_MAX, rawEnergyIndex));
  const limitations = [
    "The energy index is distinct from AI, computing, robotics and infrastructure capability.",
    "No composite technological K is published until component scales and weights are calibrated.",
  ];
  if (excludedDomains.length) {
    limitations.push(`Excluded non-assessed domains: ${excludedDomains.join(", ")}.`);
  }
  if (rawEnergyIndex !== null && rawEnergyIndex !== energyIndex) {
    limitations.push("Raw energy index lies outside the 0–6.66 display range and was clipped for display.");
  }
  return {
    status: capabilities.size || rawEnergyIndex !== null ? "PARTIAL" : "UNAVAILABLE",
    energyIndex,
    rawEnergyIndex,
    controlledPowerWatts: assessment.controlledPowerWatts,
    capabilities: Object.fromEntries(capabilities),
    // Components are kept apart so a weak energy system cannot hide behind strong AI.
    componentVector: TECHNOLOGY_DOMAINS.map((domain) =>
      domain === "ENERGY" ? energyIndex : capabilities.get(domain) ?? null,
    ),
    capabilityCoverage: {
      assessed: capabilities.size,
      expected: TECHNOLOGY_DOMAINS.length,
      ratio: capabilities.size / TECHNOLOGY_DOMAINS.length,
    },
    // A scalar K composite is withheld until domain scales and weights are validated.
    compositeTechnologyIndex: null,
    confidence: weakestConfidence(confidences),
    excludedDomains,
    provenance,
    limitations,
  };
}

export function calculateAsymmetry(
  calibratedTechnologyIndex: number | null,
  kowalskiM: number | null,
): AsymmetryResult {
  const basis =
    "NORMALIZED_CALIBRATED_TECHNOLOGY_INDEX_MINUS_NORMALIZED_HUMAN_MATURITY" as const;
  if (
    calibratedTechnologyIndex === null ||
    kowalskiM === null ||
    !isFiniteInRange(calibratedTechnologyIndex, 0, DISPLAY_MAX) ||
    !isFiniteInRange(kowalskiM, 0, KOWALSKI_EMPIRICAL_MAX)
  ) {
    return {
      status: "UNAVAILABLE",
      value: null,
      technologyIndex: calibratedTechnologyIndex,
      kowalskiM,
      normalizedTechnology: null,
      normalizedHuman: null,
      basis,
      limitations: [
        "Asymmetry requires a validated composite technology index and a complete Kowalski M score.",
        "Classical energy K alone is not interchangeable with human informational maturity.",
      ],
    };
  }
  // k_n = K / 6.66 and m_n = M / 2 place both axes on [0, 1], so A lies in [-1, 1].
  const normalizedTechnology = calibratedTechnologyIndex / DISPLAY_MAX;
  const normalizedHuman = kowalskiM / KOWALSKI_EMPIRICAL_MAX;
  return {
    status: "CALCULATED",
    value: normalizedTechnology - normalizedHuman,
    technologyIndex: calibratedTechnologyIndex,
    kowalskiM,
    normalizedTechnology,
    normalizedHuman,
    basis,
    limitations: [
      "Normalized divergence is a comparative diagnostic, not a physical law or proof of risk.",
    ],
  };
}

/**
 * Asymmetry from engine results. Only a calibrated composite K and a COMPLETE
 * M are admitted, so a partial M mean or the energy index alone can never enter A.
 */
export function calculateAsymmetryFromResults(
  kardashev: KardashevResult,
  kowalski: KowalskiResult | KowalskiPopulationResult,
): AsymmetryResult {
  const mAdmissible =
    ("coverage" in kowalski && kowalski.status === "COMPLETE") ||
    (!("coverage" in kowalski) && kowalski.status === "CALCULATED");
  return calculateAsymmetry(
    kardashev.compositeTechnologyIndex,
    mAdmissible ? kowalski.score : null,
  );
}

/**
 * SEP-001 and SEP-004: an interaction links one living and one non-living entity
 * as a separate record. It never carries or modifies either entity's score.
 */
export function validateInteraction(record: InteractionRecord): InteractionRecord {
  if (record.livingEntityClass !== "LIVING_HUMAN" && record.livingEntityClass !== "LIVING_NON_HUMAN") {
    throw new TypeError("Interaction living side must be a living entity");
  }
  if (
    record.technologyEntityClass !== "NON_LIVING_TECHNOLOGY" &&
    record.technologyEntityClass !== "NON_LIVING_INFRASTRUCTURE"
  ) {
    throw new TypeError("Interaction technology side must be a non-living entity");
  }
  if (!record.livingEntityId || !record.technologyEntityId) {
    throw new TypeError("Interaction requires both entity identifiers");
  }
  if (record.livingEntityId === record.technologyEntityId) {
    throw new TypeError("An entity cannot be both the living and non-living side of an interaction");
  }
  if (!INTERACTION_KINDS.has(record.kind)) {
    throw new TypeError(`Unsupported interaction kind: ${record.kind}`);
  }
  if (!INTERACTION_DIRECTIONS.has(record.direction)) {
    throw new TypeError(`Unsupported interaction direction: ${record.direction}`);
  }
  parseTime(record.observedAt, "Interaction observedAt");
  if (!record.evidence.length) {
    throw new TypeError("Interaction records require at least one evidence record");
  }
  validateEvidence(record.evidence, `interaction ${record.interactionId}`);
  if (record.magnitude != null && !Number.isFinite(record.magnitude)) {
    throw new RangeError("Interaction magnitude must be finite when measured");
  }
  if (record.confidence != null && !isFiniteInRange(record.confidence, 0, 1)) {
    throw new RangeError("Interaction confidence must be between 0 and 1");
  }
  return {
    ...record,
    magnitude: record.magnitude ?? null,
    confidence: record.confidence ?? evidenceConfidence(record.evidence),
  };
}
