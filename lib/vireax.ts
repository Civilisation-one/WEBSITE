import { createHash } from "node:crypto";

export const sectors = ["water", "food", "energy", "education", "environment"] as const;
export type Sector = (typeof sectors)[number];
export type Visibility = "private" | "collective";
export type Observation = {
  id: string; owner_id?: string; sector: Sector; metric: string; value: number;
  unit: string; observed_at: string; source_url: string | null;
  visibility: Visibility; created_at: string;
};
export type Brief = {
  id: string; owner_id?: string; observation_ids: string[]; summary: string;
  recommendation: string; caveat: string; evidence_hash: string; created_at: string;
};
export type Decision = {
  id: string; brief_id: string; decision: "approved_for_review" | "rejected";
  rationale: string; decided_at: string;
};

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
export function isUuid(value: unknown): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
export function validateObservation(value: unknown) {
  if (!isRecord(value)) throw new Error("Observation must be an object.");
  if (!sectors.includes(value.sector as Sector)) throw new Error("Choose a valid sector.");
  const metric = typeof value.metric === "string" ? value.metric.trim() : "";
  const unit = typeof value.unit === "string" ? value.unit.trim() : "";
  if (!/^[\p{L}\p{N} .,%/_()-]{2,80}$/u.test(metric)) throw new Error("Metric must be 2–80 plain-text characters.");
  if (!/^[\p{L}\p{N} .%/°_-]{1,24}$/u.test(unit)) throw new Error("Unit must be 1–24 plain-text characters.");
  if (typeof value.value !== "number" || !Number.isFinite(value.value) || Math.abs(value.value) > 1e12) {
    throw new Error("Enter a finite value within the supported range.");
  }
  const time = typeof value.observedAt === "string" ? Date.parse(value.observedAt) : NaN;
  if (!Number.isFinite(time) || time > Date.now() + 300_000 || time < Date.now() - 5 * 365 * 86400_000) {
    throw new Error("Observation time must be within the last five years.");
  }
  let sourceUrl: string | null = null;
  if (value.sourceUrl !== undefined && value.sourceUrl !== "") {
    if (typeof value.sourceUrl !== "string" || value.sourceUrl.length > 400) throw new Error("Source URL is too long.");
    try {
      const url = new URL(value.sourceUrl);
      if (url.protocol !== "https:") throw new Error();
      sourceUrl = url.toString();
    } catch { throw new Error("Source URL must use HTTPS."); }
  }
  if (value.visibility !== "private" && value.visibility !== "collective") {
    throw new Error("Choose private or collective visibility.");
  }
  if (value.visibility === "collective" && value.shareConsent !== true) {
    throw new Error("Explicit consent is required to share an observation.");
  }
  return {
    sector: value.sector as Sector, metric, value: value.value, unit,
    observed_at: new Date(time).toISOString(), source_url: sourceUrl,
    visibility: value.visibility as Visibility,
  };
}
export function createBrief(observations: Observation[]): Omit<Brief, "id" | "owner_id" | "created_at"> {
  if (observations.length < 2 || observations.length > 8) throw new Error("Select 2–8 observations.");
  if (new Set(observations.map((item) => item.id)).size !== observations.length) throw new Error("Duplicate observations.");
  const ordered = [...observations].sort((a, b) => a.id.localeCompare(b.id));
  const sectorNames = [...new Set(ordered.map((item) => item.sector))].sort();
  if (sectorNames.length < 2) throw new Error("Select observations from at least two sectors.");
  const digest = createHash("sha256").update(JSON.stringify(ordered.map(
    ({ id, sector, metric, value, unit, observed_at, source_url }) =>
      ({ id, sector, metric, value, unit, observed_at, source_url }),
  ))).digest("hex");
  return {
    observation_ids: ordered.map((item) => item.id),
    summary: ordered.map((item) =>
      item.sector + ": " + item.metric + " = " + item.value + " " + item.unit + " (" + item.observed_at.slice(0, 10) + ")"
    ).join("; "),
    recommendation: "Review the " + sectorNames.join(" and ") +
      " observations together. Verify their sources and measurement methods, then ask the affected sector leads to propose a bounded test. Record a baseline and an outcome before drawing conclusions.",
    caveat: "These values have different units and sampling contexts. Their co-occurrence does not establish correlation, causation, system health, or a safety decision.",
    evidence_hash: "sha256:" + digest,
  };
}
