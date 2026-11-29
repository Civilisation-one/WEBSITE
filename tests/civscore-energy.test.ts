import assert from "node:assert/strict";
import test from "node:test";
import rawNodes from "../data/civscore-nodes.json";
import energyData from "../data/civscore-energy.json";
import { calculateCountryEnergyK, getCountryEnergyRecord } from "../lib/civscore/energy";
import { annualEnergyToWatts, calculateEnergyIndex } from "../lib/kkf";

test("annual TWh converts to average watts over a 365.25-day year", () => {
  assert.equal(annualEnergyToWatts(8.766), 1e9);
  assert.throws(() => annualEnergyToWatts(0), RangeError);
  assert.throws(() => annualEnergyToWatts(Number.NaN), RangeError);
});

test("energy dataset declares its source and only holds positive, recent values for known nodes", () => {
  assert.equal(energyData.source.license, "CC BY 4.0");
  const nodeCodes = new Set(rawNodes.map((node) => node.iso2));
  for (const [iso2, record] of Object.entries(energyData.countries)) {
    assert.ok(nodeCodes.has(iso2), `${iso2} is not a CivScore node`);
    assert.ok(record.primaryEnergyTWh > 0, `${iso2} energy must be positive`);
    assert.ok(record.year >= 2015, `${iso2} data is too old`);
  }
});

test("country K_E is an energy-only infrastructure assessment, never a composite K", () => {
  const record = getCountryEnergyRecord("gb")!;
  const result = calculateCountryEnergyK("GB");
  assert.equal(result.provenance?.entityId, "energy-system:GB");
  assert.equal(result.provenance?.assessorId, "owid-energy-data");
  assert.equal(result.rawEnergyIndex, calculateEnergyIndex(annualEnergyToWatts(record.primaryEnergyTWh)));
  assert.ok(result.energyIndex! > 0.4 && result.energyIndex! < 0.7);
  assert.equal(result.compositeTechnologyIndex, null);
  assert.equal(result.capabilityCoverage.assessed, 0);
});

test("nodes without sourced energy data stay unavailable", () => {
  assert.equal(calculateCountryEnergyK("XK").status, "UNAVAILABLE");
  assert.equal(calculateCountryEnergyK(null).energyIndex, null);
});
