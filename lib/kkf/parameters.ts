import rawParameters from "../../config/civscore-parameters.json";

export interface ScoreBand {
  id: string;
  label: string;
  min: number;
  max: number;
}

export interface CivScoreParameters {
  version: string;
  kowalski: { empiricalMax: number; minimumDomainCoverage: number; bands: ScoreBand[] };
  theoretical: { min: number; max: number; bands: ScoreBand[] };
  kardashev: {
    displayMax: number;
    zeroPointLog10Watts: number;
    log10WattsPerUnit: number;
    hoursPerYear: number;
    bands: ScoreBand[];
    referenceEstimate: { value: number; label: string };
  };
  population: { minimumSample: number; intervalZ: number };
  cvComponents: { scores: { id: string; min: number; max: number }[] };
}

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

function checkBands(errors: string[], path: string, bands: unknown, from: number, to: number): void {
  if (!Array.isArray(bands) || !bands.length) {
    errors.push(`${path} must be a non-empty list`);
    return;
  }
  const ids = new Set<string>();
  bands.forEach((band: Partial<ScoreBand>, index) => {
    const at = `${path}[${index}]`;
    if (!band.id || !band.label) errors.push(`${at} needs an id and a label`);
    if (band.id && ids.has(band.id)) errors.push(`${at} repeats id ${band.id}`);
    if (band.id) ids.add(band.id);
    if (!isNumber(band.min) || !isNumber(band.max) || band.min >= band.max) {
      errors.push(`${at} needs numeric min < max`);
      return;
    }
    const expectedMin = index === 0 ? from : (bands[index - 1] as ScoreBand).max;
    if (band.min !== expectedMin) {
      errors.push(`${at} starts at ${band.min} but must start at ${expectedMin} (no gaps or overlaps)`);
    }
  });
  const last = bands[bands.length - 1] as ScoreBand;
  if (isNumber(last.max) && last.max !== to) {
    errors.push(`${path} must end at ${to}, not ${last.max}`);
  }
}

/** Returns every problem found; an empty list means the parameters are valid. */
export function validateParameters(input: unknown): string[] {
  const errors: string[] = [];
  const p = input as CivScoreParameters;
  if (!p || typeof p !== "object") return ["parameters must be an object"];
  if (!p.version) errors.push("version is required");

  const k = p.kowalski;
  if (!k || !isNumber(k.empiricalMax) || k.empiricalMax <= 0) {
    errors.push("kowalski.empiricalMax must be a positive number");
  } else {
    if (!isNumber(k.minimumDomainCoverage) || k.minimumDomainCoverage <= 0 || k.minimumDomainCoverage > 1) {
      errors.push("kowalski.minimumDomainCoverage must be greater than 0 and at most 1");
    }
    checkBands(errors, "kowalski.bands", k.bands, 0, k.empiricalMax);
  }

  const t = p.theoretical;
  if (!t || !isNumber(t.min) || !isNumber(t.max) || t.min >= t.max) {
    errors.push("theoretical needs numeric min < max");
  } else if (k && isNumber(k.empiricalMax) && t.min <= k.empiricalMax) {
    errors.push("theoretical.min must be above kowalski.empiricalMax so speculation never enters empirical scoring");
  } else {
    checkBands(errors, "theoretical.bands", t.bands, k.empiricalMax, t.max);
  }

  const kd = p.kardashev;
  if (!kd) {
    errors.push("kardashev section is required");
  } else {
    if (!isNumber(kd.displayMax) || kd.displayMax <= 0) errors.push("kardashev.displayMax must be positive");
    if (!isNumber(kd.zeroPointLog10Watts)) errors.push("kardashev.zeroPointLog10Watts must be a number");
    if (!isNumber(kd.log10WattsPerUnit) || kd.log10WattsPerUnit <= 0) {
      errors.push("kardashev.log10WattsPerUnit must be positive");
    }
    if (!isNumber(kd.hoursPerYear) || kd.hoursPerYear < 8760 || kd.hoursPerYear > 8784) {
      errors.push("kardashev.hoursPerYear must be between 8760 and 8784");
    }
    const lastBand = Array.isArray(kd.bands) ? kd.bands[kd.bands.length - 1] : undefined;
    checkBands(errors, "kardashev.bands", kd.bands, 0, lastBand && isNumber(lastBand.max) ? lastBand.max : 0);
    if (lastBand && isNumber(kd.displayMax) && lastBand.max > kd.displayMax) {
      errors.push("kardashev.bands must not exceed kardashev.displayMax");
    }
    if (!kd.referenceEstimate || !isNumber(kd.referenceEstimate.value) || !kd.referenceEstimate.label) {
      errors.push("kardashev.referenceEstimate needs a value and a label");
    }
  }

  const pop = p.population;
  if (!pop || !Number.isInteger(pop.minimumSample) || pop.minimumSample < 2) {
    errors.push("population.minimumSample must be an integer of at least 2");
  }
  if (!pop || !isNumber(pop.intervalZ) || pop.intervalZ <= 0) {
    errors.push("population.intervalZ must be positive");
  }

  const scores = p.cvComponents?.scores;
  if (!Array.isArray(scores) || !scores.length) {
    errors.push("cvComponents.scores must be a non-empty list");
  } else {
    const ids = new Set<string>();
    scores.forEach((score, index) => {
      if (!score.id || ids.has(score.id)) errors.push(`cvComponents.scores[${index}] needs a unique id`);
      ids.add(score.id);
      if (!isNumber(score.min) || !isNumber(score.max) || score.min >= score.max) {
        errors.push(`cvComponents.scores[${index}] needs numeric min < max`);
      }
    });
  }
  return errors;
}

const problems = validateParameters(rawParameters);
if (problems.length) {
  throw new Error(`Invalid config/civscore-parameters.json:\n- ${problems.join("\n- ")}`);
}

export const PARAMETERS = rawParameters as CivScoreParameters;
