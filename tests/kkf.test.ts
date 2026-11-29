import assert from "node:assert/strict";
import test from "node:test";
import {
  aggregateKowalskiPopulation,
  calculateAsymmetry,
  calculateAsymmetryFromResults,
  calculateEnergyIndex,
  calculateKardashev,
  calculateKowalski,
  classifyKowalskiM,
  validateInteraction,
  KOWALSKI_DOMAINS,
  TECHNOLOGY_DOMAINS,
  type KowalskiAssessment,
} from "../lib/kkf";

test("energy index uses actual controlled power and classical logarithmic relation", () => {
  assert.equal(calculateEnergyIndex(1e6), 0);
  assert.ok(Math.abs(calculateEnergyIndex(1e16) - 1) < 1e-12);
  assert.throws(() => calculateEnergyIndex(0), RangeError);
  assert.throws(() => calculateEnergyIndex(Number.NaN), RangeError);
});

test("Kowalski M refuses non-human and incomplete aggregation", () => {
  assert.equal(calculateKowalski(null).status, "UNAVAILABLE");
  const partial: KowalskiAssessment = {
    assessmentId: "a1", entityId: "human-1", entityClass: "LIVING_HUMAN",
    assessedAt: "2026-11-29T00:00:00Z", periodStart: "2026-01-01T00:00:00Z",
    periodEnd: "2026-11-29T00:00:00Z", assessorId: "assessor-2", independent: true,
    measurements: [{ domain: KOWALSKI_DOMAINS[0], value: 1.2, status: "ASSESSED", evidence: [] }],
  };
  const result = calculateKowalski(partial);
  assert.equal(result.status, "PARTIAL");
  assert.equal(result.score, null);
  assert.equal(result.coverage.assessed, 1);
  assert.throws(() => calculateKowalski({ ...partial, entityClass: "LIVING_NON_HUMAN" } as unknown as KowalskiAssessment), /LIVING_HUMAN/);
});

test("complete human assessment returns a bounded M score", () => {
  const assessment: KowalskiAssessment = {
    assessmentId: "a2", entityId: "human-2", entityClass: "LIVING_HUMAN",
    assessedAt: "2026-11-29T00:00:00Z", periodStart: "2026-01-01T00:00:00Z",
    periodEnd: "2026-11-29T00:00:00Z", assessorId: "independent-assessor", independent: true,
    measurements: KOWALSKI_DOMAINS.map((domain) => ({ domain, value: 1.5, status: "ASSESSED", evidence: [] })),
  };
  assert.equal(calculateKowalski(assessment).score, 1.5);
  assert.equal(classifyKowalskiM(1.5), "WISDOM");
  assert.equal(classifyKowalskiM(0.75), "STRUCTURED");
  assert.throws(() => classifyKowalskiM(2.1), RangeError);
});

test("K accepts non-living technology only and keeps AI profile distinct from energy K", () => {
  assert.equal(calculateKardashev(null).status, "UNAVAILABLE");
  const result = calculateKardashev({
    assessmentId: "k1", entityId: "ai-node-1", entityClass: "NON_LIVING_TECHNOLOGY",
    assessedAt: "2026-11-29T00:00:00Z", periodStart: "2026-01-01T00:00:00Z",
    periodEnd: "2026-11-29T00:00:00Z", assessorId: "assessor", independent: true,
    controlledPowerWatts: 1e16,
    capabilities: TECHNOLOGY_DOMAINS.map((domain) => ({
      domain, value: 2, scaleVersion: "TECH-CAP-001", status: "ASSESSED", evidence: [],
    })),
  });
  assert.equal(result.rawEnergyIndex, 1);
  assert.equal(result.compositeTechnologyIndex, null);
  assert.equal(result.capabilityCoverage.ratio, 1);
  assert.throws(() => calculateKardashev({
    ...({} as object), entityClass: "LIVING_HUMAN",
  } as never), /K accepts non-living/);
});

test("asymmetry remains unavailable without calibrated technology index and complete M", () => {
  assert.equal(calculateAsymmetry(null, 1.2).status, "UNAVAILABLE");
  const result = calculateAsymmetry(3.33, 1);
  assert.equal(result.status, "CALCULATED");
  assert.ok(Math.abs(result.value!) < 1e-12);
});

const humanAssessment = (overrides: Partial<KowalskiAssessment> = {}, value = 1.5): KowalskiAssessment => ({
  assessmentId: "a3", entityId: "human-3", entityClass: "LIVING_HUMAN",
  assessedAt: "2026-11-29T00:00:00Z", periodStart: "2026-01-01T00:00:00Z",
  periodEnd: "2026-11-29T00:00:00Z", assessorId: "independent-assessor", independent: true,
  measurements: KOWALSKI_DOMAINS.map((domain) => ({ domain, value, status: "ASSESSED", evidence: [] })),
  ...overrides,
});

const evidence = (confidence: number) => ({
  evidenceId: `e-${confidence}`, grade: "E3" as const, sourceRefs: ["ref"],
  observedAt: "2026-06-01T00:00:00Z", method: "audit", confidence,
});

test("SEP-010: self-assessment and non-independent assessments are refused", () => {
  assert.throws(() => calculateKowalski(humanAssessment({ assessorId: "human-3" })), /own KKF score/);
  assert.throws(() => calculateKowalski(humanAssessment({ independent: false })), /independent/);
});

test("SEP-009: results carry provenance and reject inconsistent periods", () => {
  const result = calculateKowalski(humanAssessment());
  assert.equal(result.provenance?.assessorId, "independent-assessor");
  assert.equal(result.provenance?.frameworkVersion, "KKF-002");
  assert.throws(() => calculateKowalski(humanAssessment({ periodStart: "2027-01-01T00:00:00Z" })), RangeError);
  assert.throws(() => calculateKowalski(humanAssessment({ assessedAt: "not-a-date" })), /ISO-8601/);
});

test("SEP-007: unknown domains are excluded, never scored as neutral", () => {
  const assessment = humanAssessment();
  assessment.measurements[0] = { ...assessment.measurements[0], status: "UNKNOWN", value: 0 };
  const result = calculateKowalski(assessment);
  assert.equal(result.status, "PARTIAL");
  assert.equal(result.score, null);
  assert.deepEqual(result.excludedDomains, [KOWALSKI_DOMAINS[0]]);
});

test("confidence is the weakest evidenced domain and unknown when evidence is missing", () => {
  assert.equal(calculateKowalski(humanAssessment()).confidence, null);
  const assessment = humanAssessment();
  assessment.measurements = assessment.measurements.map((m, i) => ({
    ...m, evidence: [evidence(i === 3 ? 0.4 : 0.9)],
  }));
  assert.ok(Math.abs(calculateKowalski(assessment).confidence! - 0.4) < 1e-12);
  assessment.measurements[0].evidence = [evidence(1.2)];
  assert.throws(() => calculateKowalski(assessment), RangeError);
});

test("population M is a separate record with uncertainty and excludes incomplete individuals", () => {
  const individuals = [1.0, 1.2, 1.4].map((value, i) =>
    calculateKowalski(humanAssessment({ entityId: `h-${i}`, assessmentId: `p-${i}` }, value)));
  const partial = calculateKowalski(humanAssessment({
    entityId: "h-partial", measurements: [{ domain: KOWALSKI_DOMAINS[0], value: 2, status: "ASSESSED", evidence: [] }],
  }));
  const population = aggregateKowalskiPopulation("pop-1", [...individuals, partial], undefined, 10);
  assert.equal(population.status, "CALCULATED");
  assert.ok(Math.abs(population.score! - 1.2) < 1e-12);
  assert.ok(Math.abs(population.standardDeviation! - 0.2) < 1e-12);
  assert.equal(population.sampleSize, 3);
  assert.equal(population.excludedIndividuals, 1);
  assert.equal(population.sampleCoverage, 0.3);
  assert.ok(population.interval95!.low < 1.2 && population.interval95!.high > 1.2);
  assert.equal(individuals[0].score, 1.0, "individual records are not modified");
  assert.equal(aggregateKowalskiPopulation("pop-2", [individuals[0]]).status, "UNAVAILABLE");
  assert.throws(() => aggregateKowalskiPopulation("pop-3", [individuals[0], individuals[0]]), /Duplicate/);
  const weighted = aggregateKowalskiPopulation("pop-4", individuals, {
    kind: "WEIGHTED_MEAN", weights: { "h-0": 1, "h-1": 1, "h-2": 2 },
  });
  assert.ok(Math.abs(weighted.score! - 1.25) < 1e-12);
});

test("K component vector keeps energy K_E separate from capability domains", () => {
  const result = calculateKardashev({
    assessmentId: "k2", entityId: "grid-1", entityClass: "NON_LIVING_INFRASTRUCTURE",
    assessedAt: "2026-11-29T00:00:00Z", periodStart: "2026-01-01T00:00:00Z",
    periodEnd: "2026-11-29T00:00:00Z", assessorId: "assessor", independent: true,
    controlledPowerWatts: 1e16,
    capabilities: [
      { domain: "ARTIFICIAL_INTELLIGENCE", value: 4, scaleVersion: "TECH-CAP-001", status: "ASSESSED", evidence: [] },
      { domain: "ROBOTICS", value: 0, scaleVersion: "TECH-CAP-001", status: "CONFLICT", evidence: [] },
    ],
  });
  const vector = Object.fromEntries(TECHNOLOGY_DOMAINS.map((d, i) => [d, result.componentVector[i]]));
  assert.equal(vector.ENERGY, 1);
  assert.equal(vector.ARTIFICIAL_INTELLIGENCE, 4);
  assert.equal(vector.ROBOTICS, null);
  assert.deepEqual(result.excludedDomains, ["ROBOTICS"]);
  assert.throws(() => calculateKardashev({
    assessmentId: "k3", entityId: "ai-1", entityClass: "NON_LIVING_TECHNOLOGY",
    assessedAt: "2026-11-29T00:00:00Z", periodStart: "2026-01-01T00:00:00Z",
    periodEnd: "2026-11-29T00:00:00Z", assessorId: "ai-1", independent: true,
    controlledPowerWatts: null, capabilities: [],
  }), /own KKF score/);
});

test("asymmetry reports K, M and normalized coordinates and admits only complete M", () => {
  const result = calculateAsymmetry(6.66, 0);
  assert.equal(result.value, 1);
  assert.equal(result.normalizedTechnology, 1);
  assert.equal(result.normalizedHuman, 0);
  assert.equal(result.technologyIndex, 6.66);
  assert.equal(calculateAsymmetry(0, 2).value, -1);

  const kardashev = { ...calculateKardashev(null), compositeTechnologyIndex: 3.33 };
  const complete = calculateKowalski(humanAssessment({}, 1));
  assert.ok(Math.abs(calculateAsymmetryFromResults(kardashev, complete).value!) < 1e-12);
  const partial = calculateKowalski(humanAssessment({
    measurements: [{ domain: KOWALSKI_DOMAINS[0], value: 2, status: "ASSESSED", evidence: [] }],
  }));
  assert.equal(calculateAsymmetryFromResults(kardashev, partial).status, "UNAVAILABLE");
  // Energy index alone never stands in for a composite K.
  assert.equal(calculateAsymmetryFromResults(calculateKardashev(null), complete).status, "UNAVAILABLE");
});

test("SEP-001/004: interactions link living to non-living entities as separate evidenced records", () => {
  const record = {
    interactionId: "i1", livingEntityId: "pop-1", livingEntityClass: "LIVING_HUMAN" as const,
    technologyEntityId: "ai-1", technologyEntityClass: "NON_LIVING_TECHNOLOGY" as const,
    kind: "ASSISTS" as const, direction: "TECH_TO_LIVING" as const,
    observedAt: "2026-06-01T00:00:00Z", evidence: [evidence(0.7)],
  };
  const validated = validateInteraction(record);
  assert.equal(validated.confidence, 0.7);
  assert.equal(validated.magnitude, null);
  assert.throws(() => validateInteraction({ ...record, technologyEntityClass: "LIVING_HUMAN" } as never), /non-living/);
  assert.throws(() => validateInteraction({ ...record, technologyEntityId: "pop-1" }), /both the living/);
  assert.throws(() => validateInteraction({ ...record, evidence: [] }), /evidence/);
  assert.throws(() => validateInteraction({ ...record, confidence: 2 }), RangeError);
});
