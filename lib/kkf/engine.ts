import {
  KOWALSKI_DOMAINS,
  TECHNOLOGY_DOMAINS,
  type AsymmetryResult,
  type KardashevAssessment,
  type KardashevResult,
  type KowalskiAssessment,
  type KowalskiResult,
} from "./types";

export const KKF_VERSION = "KKF-002";
export const KOWALSKI_EMPIRICAL_MAX = 2;
export const DISPLAY_MAX = 6.66;
export const MINIMUM_KOWALSKI_COVERAGE = 1;

function isFiniteInRange(value: number, min: number, max: number): boolean {
  return Number.isFinite(value) && value >= min && value <= max;
}

export function calculateEnergyIndex(controlledPowerWatts: number): number {
  if (!Number.isFinite(controlledPowerWatts) || controlledPowerWatts <= 0) {
    throw new RangeError("controlledPowerWatts must be a finite positive number");
  }
  // Classical continuous Kardashev extension: K=0 at 10^6 W.
  // Do not clamp the raw result: retain out-of-display-range measurements.
  return (Math.log10(controlledPowerWatts) - 6) / 10;
}

export function classifyKowalskiM(score: number): string {
  if (!isFiniteInRange(score, 0, KOWALSKI_EMPIRICAL_MAX)) {
    throw new RangeError("Kowalski M must be between 0 and 2 in the empirical model");
  }
  if (score < 0.5) return "FRAGMENTED";
  if (score < 1) return "STRUCTURED";
  if (score < 1.5) return "INTEGRATED";
  return "WISDOM";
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
      limitations: ["No verified human assessment dataset is connected."],
    };
  }
  if (assessment.entityClass !== "LIVING_HUMAN") {
    throw new TypeError("Kowalski M accepts LIVING_HUMAN assessments only");
  }
  const byDomain = new Map<string, number>();
  for (const measurement of assessment.measurements) {
    if (!KOWALSKI_DOMAINS.includes(measurement.domain)) {
      throw new TypeError(`Unsupported Kowalski domain: ${measurement.domain}`);
    }
    if (!isFiniteInRange(measurement.value, 0, KOWALSKI_EMPIRICAL_MAX)) {
      throw new RangeError(`Invalid M value for ${measurement.domain}`);
    }
    if (byDomain.has(measurement.domain)) {
      throw new TypeError(`Duplicate Kowalski domain: ${measurement.domain}`);
    }
    byDomain.set(measurement.domain, measurement.value);
  }
  const assessed = byDomain.size;
  const ratio = assessed / KOWALSKI_DOMAINS.length;
  const complete = assessed === KOWALSKI_DOMAINS.length;
  const domainScores = Object.fromEntries(byDomain) as KowalskiResult["domainScores"];
  // A partial mean is intentionally not promoted to a comparable M score.
  const score = complete
    ? KOWALSKI_DOMAINS.reduce((sum, domain) => sum + (byDomain.get(domain) ?? 0), 0) /
      KOWALSKI_DOMAINS.length
    : null;
  return {
    status: complete ? "COMPLETE" : assessed > 0 ? "PARTIAL" : "UNAVAILABLE",
    score,
    coverage: { assessed, expected: KOWALSKI_DOMAINS.length, ratio },
    domainScores,
    limitations: complete
      ? ["Equal domain weights are a provisional baseline, not empirically validated."]
      : ["Incomplete domain coverage: no aggregate M score is published."],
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
      capabilityCoverage: { assessed: 0, expected: TECHNOLOGY_DOMAINS.length, ratio: 0 },
      compositeTechnologyIndex: null,
      limitations: ["No verified technological assessment dataset is connected."],
    };
  }
  if (
    assessment.entityClass !== "NON_LIVING_TECHNOLOGY" &&
    assessment.entityClass !== "NON_LIVING_INFRASTRUCTURE"
  ) {
    throw new TypeError("K accepts non-living technology or infrastructure assessments only");
  }
  const capabilities = new Map<string, number>();
  for (const item of assessment.capabilities) {
    if (!TECHNOLOGY_DOMAINS.includes(item.domain)) {
      throw new TypeError(`Unsupported technology domain: ${item.domain}`);
    }
    if (!isFiniteInRange(item.value, 0, DISPLAY_MAX)) {
      throw new RangeError(`Invalid technology capability value for ${item.domain}`);
    }
    if (capabilities.has(item.domain)) {
      throw new TypeError(`Duplicate technology domain: ${item.domain}`);
    }
    capabilities.set(item.domain, item.value);
  }
  const rawEnergyIndex =
    assessment.controlledPowerWatts === null
      ? null
      : calculateEnergyIndex(assessment.controlledPowerWatts);
  return {
    status: capabilities.size || rawEnergyIndex !== null ? "PARTIAL" : "UNAVAILABLE",
    energyIndex: rawEnergyIndex === null ? null : Math.max(0, Math.min(DISPLAY_MAX, rawEnergyIndex)),
    rawEnergyIndex,
    controlledPowerWatts: assessment.controlledPowerWatts,
    capabilities: Object.fromEntries(capabilities),
    capabilityCoverage: {
      assessed: capabilities.size,
      expected: TECHNOLOGY_DOMAINS.length,
      ratio: capabilities.size / TECHNOLOGY_DOMAINS.length,
    },
    // A scalar K composite is withheld until domain scales and weights are validated.
    compositeTechnologyIndex: null,
    limitations: [
      "The energy index is distinct from AI, computing, robotics and infrastructure capability.",
      "No composite technological K is published until component scales and weights are calibrated.",
    ],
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
      basis,
      limitations: [
        "Asymmetry requires a validated composite technology index and a complete Kowalski M score.",
        "Classical energy K alone is not interchangeable with human informational maturity.",
      ],
    };
  }
  return {
    status: "CALCULATED",
    value: calibratedTechnologyIndex / DISPLAY_MAX - kowalskiM / KOWALSKI_EMPIRICAL_MAX,
    basis,
    limitations: [
      "Normalized divergence is a comparative diagnostic, not a physical law or proof of risk.",
    ],
  };
}
