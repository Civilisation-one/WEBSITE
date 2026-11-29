import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateAsymmetry,
  calculateEnergyIndex,
  calculateKardashev,
  calculateKowalski,
  classifyKowalskiM,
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
