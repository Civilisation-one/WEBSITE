import { HORIZONS, GTIMS_VERSION, type ThreatRecord, type Interval } from "./types";

export interface ValidationIssue { path: string; message: string; severity: "error" | "warning" }

const in01 = (n: unknown) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1;
const ordered = (i: Interval) => i.low <= i.mid && i.mid <= i.high;
const iso = (s: unknown) => typeof s === "string" && !Number.isNaN(Date.parse(s));

/**
 * Validates a record against GTIMS-001. Errors block publication;
 * warnings are shown on the dashboard as evidence gaps.
 */
export function validateThreat(r: ThreatRecord): ValidationIssue[] {
  const out: ValidationIssue[] = [];
  const err = (path: string, message: string) => out.push({ path, message, severity: "error" });
  const warn = (path: string, message: string) => out.push({ path, message, severity: "warning" });

  if (r.gtims !== GTIMS_VERSION) err("gtims", `expected ${GTIMS_VERSION}`);
  if (!r.id?.trim()) err("id", "required");
  if (!r.definition?.trim()) err("definition", "a precise hazard definition is required");
  if (!iso(r.updatedAt)) err("updatedAt", "must be ISO-8601");
  if (!in01(r.confidence)) err("confidence", "must be in [0,1]");
  if (!r.infoHazardReviewed) err("infoHazardReviewed", "record must pass info-hazard review before publication");

  const sourceIds = new Set(r.sources.map((s) => s.id));
  const checkRefs = (path: string, ids: string[]) => {
    if (ids.length === 0) err(path, "at least one source is required");
    for (const id of ids) if (!sourceIds.has(id)) err(path, `unknown source id "${id}"`);
  };

  r.probabilities.forEach((p, i) => {
    const path = `probabilities[${i}]`;
    if (!HORIZONS.includes(p.horizon)) err(path, `invalid horizon ${p.horizon}`);
    if (![p.low, p.mid, p.high].every(in01)) err(path, "bounds must be in [0,1]");
    else if (!ordered(p)) err(path, "require low <= mid <= high");
    if (!p.method?.trim()) err(path, "method is required");
    if (p.standing !== "advisory" && p.standing !== "verified") err(path, "standing must be advisory or verified");
    if (typeof p.calibrated !== "boolean") err(path, "calibrated flag is required");
    if (p.kind === "model" && !p.admissionRef) warn(path, "model estimate without a GTIMS-001 admission reference");
    if (!iso(p.issuedAt)) err(path, "issuedAt must be ISO-8601");
    checkRefs(path, p.sourceIds);
  });
  const seen = new Set<string>();
  for (const p of r.probabilities) {
    const k = `${p.horizon}|${p.kind}|${p.standing}`;
    if (seen.has(k)) err("probabilities", `duplicate estimate for ${k}; supersede via revision instead`);
    seen.add(k);
  }
  if (r.probabilities.length === 0) warn("probabilities", "no probability estimate — dashboard should show ⚪ insufficient evidence");

  for (const [name, v] of [["vulnerability", r.vulnerability], ["preparedness", r.preparedness]] as const) {
    if (![v.value.low, v.value.mid, v.value.high].every(in01) || !ordered(v.value)) err(name, "interval must be ordered and in [0,1]");
    if (!v.method?.trim()) err(name, "method is required");
  }

  const imp = r.impact;
  for (const key of ["deaths", "economicLossUsd", "systemicDisruption"] as const) {
    const v = imp[key];
    if (v && (!ordered(v) || v.low < 0)) err(`impact.${key}`, "interval must be ordered and non-negative");
  }
  if (imp.systemicDisruption && imp.systemicDisruption.high > 1) err("impact.systemicDisruption", "must be <= 1");
  if (!imp.deaths && !imp.economicLossUsd && !imp.systemicDisruption) warn("impact", "no quantified impact");

  r.perception.forEach((m, i) => {
    if (!m.metric?.trim()) err(`perception[${i}].metric`, "state which metric (e.g. importance vs imminence)");
    if (!m.wave?.trim()) err(`perception[${i}].wave`, "survey wave is required");
    checkRefs(`perception[${i}]`, m.sourceIds);
  });
  r.observed.forEach((o, i) => checkRefs(`observed[${i}]`, o.sourceIds));
  r.dependencies.forEach((d, i) => {
    if (!in01(d.strength)) err(`dependencies[${i}].strength`, "must be in [0,1]");
    if (d.targetThreatId === r.id) err(`dependencies[${i}]`, "self-dependency");
    checkRefs(`dependencies[${i}]`, d.sourceIds);
  });
  r.counterevidence.forEach((c, i) => {
    checkRefs(`counterevidence[${i}]`, c.sourceIds);
    if (!c.addressed) warn(`counterevidence[${i}]`, "unaddressed counterevidence");
  });
  if (r.counterevidence.length === 0) warn("counterevidence", "no counterevidence recorded — was it sought?");
  if (r.sources.every((s) => s.tier === "press" || s.tier === "unverified"))
    warn("sources", "no primary, peer-reviewed or official source");

  return out;
}

export const isPublishable = (r: ThreatRecord) => validateThreat(r).every((i) => i.severity !== "error");
