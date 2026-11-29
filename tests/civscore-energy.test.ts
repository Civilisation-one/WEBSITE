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

test("global K_E series covers consecutive years and rises with world energy use", async () => {
  const { globalEnergyKSeries } = await import("../lib/civscore/energy");
  const series = globalEnergyKSeries();
  assert.ok(series.length >= 50);
  series.forEach((point, i) => {
    if (i) assert.equal(point.year, series[i - 1].year + 1);
    assert.ok(point.energyIndex > 0.5 && point.energyIndex < 1);
  });
  assert.ok(series.at(-1)!.energyIndex > series[0].energyIndex);
});

test("global panel publishes only K_E and marks M and asymmetry unavailable", async () => {
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { default: GlobalScorePanel } = await import("../components/civscore/GlobalScorePanel");
  const markup = renderToStaticMarkup(createElement(GlobalScorePanel));
  assert.match(markup, /Collective global CivScore/);
  assert.match(markup, /World K_E · Energy/);
  assert.match(markup, /Global Kowalski M<\/dt><dd>Unavailable/);
  assert.match(markup, /Asymmetry<\/dt><dd>Unavailable/);
  assert.match(markup, /Country average K_E<\/dt><dd>0\.\d{3}/);
  assert.match(markup, /not the global score/);
  assert.match(markup, /Our World in Data/);
  assert.doesNotMatch(markup, /NaN|undefined/);
});

test("country average is the unweighted mean of published country K_E values", async () => {
  const { countryEnergyAverage, calculateCountryEnergyK } = await import("../lib/civscore/energy");
  const average = countryEnergyAverage();
  const codes = Object.keys(energyData.countries);
  const expected = codes.reduce((sum, code) => sum + calculateCountryEnergyK(code).energyIndex!, 0) / codes.length;
  assert.equal(average.countries, codes.length);
  assert.ok(Math.abs(average.mean - expected) < 1e-12);
  assert.ok(average.mean > 0 && average.mean < 1);
});
