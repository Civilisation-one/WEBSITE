import assert from "node:assert/strict";
import test from "node:test";
import rawParameters from "../config/civscore-parameters.json";
import { calculateEnergyIndex, classifyKowalskiM, PARAMETERS, validateParameters } from "../lib/kkf";

const copy = () => structuredClone(rawParameters) as typeof rawParameters;

test("the shipped parameters file is valid", () => {
  assert.deepEqual(validateParameters(rawParameters), []);
});

test("engine reads its scale from the parameters file", () => {
  assert.equal(classifyKowalskiM(0), PARAMETERS.kowalski.bands[0].id);
  assert.equal(classifyKowalskiM(PARAMETERS.kowalski.empiricalMax), PARAMETERS.kowalski.bands.at(-1)!.id);
  const { zeroPointLog10Watts, log10WattsPerUnit } = PARAMETERS.kardashev;
  assert.equal(calculateEnergyIndex(10 ** (zeroPointLog10Watts + log10WattsPerUnit)), 1);
});

test("gaps, overlaps and wrong end points in bands are rejected", () => {
  const gap = copy();
  gap.kowalski.bands[1].min = 0.6;
  assert.match(validateParameters(gap).join(), /kowalski\.bands\[1\] starts at 0\.6 but must start at 0\.5/);

  const end = copy();
  end.kowalski.bands[3].max = 1.9;
  assert.match(validateParameters(end).join(), /must end at 2/);

  const inverted = copy();
  inverted.kardashev.bands[0].max = 0;
  assert.match(validateParameters(inverted).join(), /min < max/);
});

test("speculative range can never overlap empirical scoring", () => {
  const overlap = copy();
  overlap.theoretical.min = 1.8;
  assert.match(validateParameters(overlap).join(), /theoretical\.min must be above/);
});

test("other invalid values are reported with their path", () => {
  const bad = copy();
  bad.population.minimumSample = 1;
  bad.kardashev.hoursPerYear = 9000;
  bad.cvComponents.scores[1].id = "cv_score";
  const problems = validateParameters(bad).join("\n");
  assert.match(problems, /population\.minimumSample/);
  assert.match(problems, /hoursPerYear/);
  assert.match(problems, /cvComponents\.scores\[1\] needs a unique id/);
});
