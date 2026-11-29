/**
 * Verifies every CivScore parameter and data file after an edit.
 * Run: npm run check:parameters
 */
import { readFileSync } from "node:fs";
import { validateParameters } from "../lib/kkf/parameters";

type Check = { file: string; problems: string[]; summary: string };
type Json = Record<string, unknown>;
type Node = { iso2?: string; latitude?: number; longitude?: number };
type EnergyFile = { source?: Record<string, string>; countries?: Record<string, { primaryEnergyTWh?: number; year?: number }> };
type GlobalFile = { series?: { year: number; primaryEnergyTWh?: number }[] };
type ParametersShape = { kowalski?: { bands?: unknown[] }; kardashev?: { bands?: unknown[] }; cvComponents?: { scores?: unknown[] } };

const read = <T = Json>(file: string): T => JSON.parse(readFileSync(file, "utf8")) as T;
const checks: Check[] = [];

function check<T>(file: string, run: (data: T) => { problems: string[]; summary: string }) {
  try {
    checks.push({ file, ...run(read<T>(file)) });
  } catch (error) {
    checks.push({ file, problems: [`cannot be read as JSON: ${(error as Error).message}`], summary: "" });
  }
}

check<ParametersShape>("config/civscore-parameters.json", (data) => ({
  problems: validateParameters(data),
  summary: `${data.kowalski?.bands?.length ?? 0} M bands, ${data.kardashev?.bands?.length ?? 0} K bands, ${data.cvComponents?.scores?.length ?? 0} CV components`,
}));

check<Node[]>("data/civscore-nodes.json", (nodes) => {
  const problems: string[] = [];
  const ids = new Set<string>();
  nodes.forEach((node, i) => {
    if (!node.iso2 || ids.has(node.iso2)) problems.push(`node ${i} needs a unique iso2`);
    if (node.iso2) ids.add(node.iso2);
    if (!(node.latitude !== undefined && node.latitude >= -90 && node.latitude <= 90)) problems.push(`${node.iso2}: latitude out of range`);
    if (!(node.longitude !== undefined && node.longitude >= -180 && node.longitude <= 180)) problems.push(`${node.iso2}: longitude out of range`);
  });
  return { problems, summary: `${nodes.length} nodes` };
});

check<EnergyFile>("data/civscore-energy.json", (data) => {
  const problems: string[] = [];
  const nodeCodes = new Set(read<Node[]>("data/civscore-nodes.json").map((node) => node.iso2));
  for (const key of ["dataset", "url", "license", "retrievedAt"]) {
    if (!data.source?.[key]) problems.push(`source.${key} is required`);
  }
  for (const [iso2, record] of Object.entries(data.countries ?? {})) {
    if (!nodeCodes.has(iso2)) problems.push(`${iso2}: not a CivScore node`);
    if (!(record.primaryEnergyTWh !== undefined && record.primaryEnergyTWh > 0)) problems.push(`${iso2}: primaryEnergyTWh must be positive (remove the country instead of using 0)`);
    if (!Number.isInteger(record.year)) problems.push(`${iso2}: year must be a whole number`);
  }
  return { problems, summary: `${Object.keys(data.countries ?? {}).length} countries` };
});

check<GlobalFile>("data/civscore-global-energy.json", (data) => {
  const problems: string[] = [];
  (data.series ?? []).forEach((point, i, all) => {
    if (!(point.primaryEnergyTWh !== undefined && point.primaryEnergyTWh > 0)) problems.push(`${point.year}: primaryEnergyTWh must be positive`);
    if (i && point.year !== all[i - 1].year + 1) problems.push(`${point.year}: years must be consecutive`);
  });
  return { problems, summary: `${data.series?.length ?? 0} years` };
});

let failed = 0;
for (const { file, problems, summary } of checks) {
  if (problems.length) {
    failed += 1;
    console.log(`✗ ${file}`);
    problems.forEach((problem) => console.log(`    - ${problem}`));
  } else {
    console.log(`✓ ${file} (${summary})`);
  }
}
console.log(failed ? `\n${failed} file(s) need fixing.` : "\nAll parameter files are valid.");
process.exitCode = failed ? 1 : 0;
