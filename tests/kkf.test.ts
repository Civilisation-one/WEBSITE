import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateAsymmetry,
  calculateEnergyIndex,
  calculateKardashev,
  calculateKowalski,
  KOWALSKI_DOMAINS,
  type KowalskiAssessment,
} from "../lib/kkf";

test("missing country datasets remain unavailable rather than becoming zero", () => {
  assert.equal(calculateKowalski(null).status, "UNAVAILABLE");
  assert.equal(calculateKowalski(null).score, null);
  assert.equal(calculateKardashev(null).status, "UNAVAILABLE");
  assert.equal(calculateKardashev(null).energyIndex, null);
  assert.equal(calculateAsymmetry(null, null).status, "UNAVAILABLE");
});

test("Kowalski M accepts human assessments only and withholds partial scores", () => {
  const assessment: KowalskiAssessment = {
    assessmentId: "test-assessment",
    entityId: "human-cohort",
    entityClass: "LIVING_HUMAN",
    assessedAt: "2026-11-29T00:00:00Z",
    periodStart: "2026-01-01T00:00:00Z",
    periodEnd: "2026-11-29T00:00:00Z",
    measurements: [
      {
        domain: KOWALSKI_DOMAINS[0],
        value: 1.2,
        status: "ASSESSED",
        evidence: [],
      },
    ],
    assessorId: "independent-assessor",
    independent: true,
  };

  const result = calculateKowalski(assessment);
  assert.equal(result.status, "PARTIAL");
  assert.equal(result.score, null);
  assert.equal(result.coverage.assessed, 1);
});

test("energy index is separate from technology composite and asymmetry", () => {
  assert.equal(calculateEnergyIndex(1e6), 0);
  const technology = calculateKardashev({
    assessmentId: "test-technology",
    entityId: "infrastructure",
    entityClass: "NON_LIVING_INFRASTRUCTURE",
    assessedAt: "2026-11-29T00:00:00Z",
    periodStart: "2026-01-01T00:00:00Z",
    periodEnd: "2026-11-29T00:00:00Z",
    controlledPowerWatts: 1e16,
    capabilities: [],
    assessorId: "independent-assessor",
    independent: true,
  });

  assert.equal(technology.energyIndex, 1);
  assert.equal(technology.compositeTechnologyIndex, null);
  assert.equal(calculateAsymmetry(technology.compositeTechnologyIndex, null).value, null);
});
