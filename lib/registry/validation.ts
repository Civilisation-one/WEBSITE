import type {
  AttestationType,
  CountryClassification,
  NodeType,
  PublicRegistryNode,
  QualityStatus,
  RegistryCountry,
  RegistryNode,
  RegistryVisibility,
} from "./types";

const ISO2_RE = /^[A-Z]{2}$/;
const ISO3_RE = /^[A-Z]{3}$/;
const NUMERIC_CODE_RE = /^[0-9]{3}$/;
const NODE_CODE_RE = /^C1-[A-Z0-9][A-Z0-9-]{2,62}$/;
const CODE_TOKEN_RE = /^[A-Z0-9][A-Z0-9_.-]{1,79}$/;
const FINGERPRINT_RE = /^[a-f0-9]{32,128}$/;
const SHA256_RE = /^[a-f0-9]{64}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const VALID_NODE_TYPES: readonly NodeType[] = [
  "CAPITAL",
  "MEMBER",
  "INSTITUTION",
  "RESEARCH",
  "INFRASTRUCTURE",
  "OBSERVER",
  "GOVERNANCE",
  "CENTRE",
];

export const VALID_COUNTRY_CLASSIFICATIONS: readonly CountryClassification[] = [
  "COUNTRY",
  "TERRITORY",
  "DISPUTED",
  "OTHER",
];

export const VALID_VISIBILITIES: readonly RegistryVisibility[] = [
  "PUBLIC",
  "MEMBERS",
  "PRIVATE",
];

export const VALID_ATTESTATION_TYPES: readonly AttestationType[] = [
  "IDENTITY",
  "OWNERSHIP",
  "INSTITUTIONAL",
  "KEY_CONTROL",
  "INFRASTRUCTURE",
];

export const VALID_QUALITY_STATUSES: readonly QualityStatus[] = [
  "LIVE",
  "STALE",
  "UNAVAILABLE",
  "SIMULATED",
  "ESTIMATED",
  "PARTIAL",
  "INVALID",
  "UNVERIFIED",
];

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

export function isIso2(value: unknown): value is string {
  return typeof value === "string" && ISO2_RE.test(value);
}

export function isIso3(value: unknown): value is string {
  return typeof value === "string" && ISO3_RE.test(value);
}

export function isNumericCode(value: unknown): value is string {
  return typeof value === "string" && NUMERIC_CODE_RE.test(value);
}

export function isNodeCode(value: unknown): value is string {
  return typeof value === "string" && NODE_CODE_RE.test(value);
}

export function validateCoordinatePair(
  latitude: unknown,
  longitude: unknown,
): { ok: true; latitude: number | null; longitude: number | null } | { ok: false; error: string } {
  if ((latitude === null || latitude === undefined) && (longitude === null || longitude === undefined)) {
    return { ok: true, latitude: null, longitude: null };
  }
  if (typeof latitude !== "number" || typeof longitude !== "number") {
    return { ok: false, error: "Latitude and longitude must both be numbers or both omitted" };
  }
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    return { ok: false, error: "Latitude must be between -90 and 90" };
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return { ok: false, error: "Longitude must be between -180 and 180" };
  }
  return { ok: true, latitude, longitude };
}

export interface CountrySeedInput {
  iso2: string;
  iso3: string;
  numeric_code?: string | null;
  name: string;
  official_name?: string | null;
  region?: string | null;
  subregion?: string | null;
  capital_name?: string | null;
  capital_latitude?: number | null;
  capital_longitude?: number | null;
  classification?: CountryClassification;
}

export function validateCountryDataset(records: CountrySeedInput[]): {
  valid: CountrySeedInput[];
  errors: string[];
} {
  const seenIso2 = new Set<string>();
  const seenIso3 = new Set<string>();
  const seenNumeric = new Set<string>();
  const valid: CountrySeedInput[] = [];
  const errors: string[] = [];

  for (let idx = 0; idx < records.length; idx++) {
    const row = records[idx];
    const label = `row[${idx}] (${row.iso2 || "unknown"})`;

    if (!isIso2(row.iso2)) {
      errors.push(`${label}: invalid iso2`);
      continue;
    }
    if (!isIso3(row.iso3)) {
      errors.push(`${label}: invalid iso3`);
      continue;
    }
    if (row.numeric_code != null && !isNumericCode(row.numeric_code)) {
      errors.push(`${label}: invalid numeric_code`);
      continue;
    }
    if (!row.name || row.name.trim().length === 0 || row.name.trim().length > 160) {
      errors.push(`${label}: invalid name`);
      continue;
    }
    const coords = validateCoordinatePair(row.capital_latitude, row.capital_longitude);
    if (!coords.ok) {
      errors.push(`${label}: ${coords.error}`);
      continue;
    }
    if (row.classification && !VALID_COUNTRY_CLASSIFICATIONS.includes(row.classification)) {
      errors.push(`${label}: invalid classification`);
      continue;
    }
    if (seenIso2.has(row.iso2)) {
      errors.push(`${label}: duplicate iso2 ${row.iso2}`);
      continue;
    }
    if (seenIso3.has(row.iso3)) {
      errors.push(`${label}: duplicate iso3 ${row.iso3}`);
      continue;
    }
    if (row.numeric_code && seenNumeric.has(row.numeric_code)) {
      errors.push(`${label}: duplicate numeric_code ${row.numeric_code}`);
      continue;
    }

    seenIso2.add(row.iso2);
    seenIso3.add(row.iso3);
    if (row.numeric_code) seenNumeric.add(row.numeric_code);
    valid.push({
      ...row,
      name: row.name.trim(),
      capital_latitude: coords.latitude,
      capital_longitude: coords.longitude,
      classification: row.classification ?? "COUNTRY",
    });
  }

  return { valid, errors };
}

export function isPubliclyVisibleNode(
  node: Pick<RegistryNode, "visibility" | "lifecycle_status">,
): boolean {
  return node.visibility === "PUBLIC" && node.lifecycle_status === "ACTIVE";
}

/**
 * Privacy-preserving public representation:
 * - Never exposes operator_id in public responses.
 * - Never publishes coordinates for MEMBER nodes or non-public/inactive nodes.
 */
export function sanitizePublicNode(node: RegistryNode): PublicRegistryNode | null {
  if (!isPubliclyVisibleNode(node)) return null;
  const { operator_id: _omitted, ...rest } = node;
  void _omitted;
  if (node.node_type === "MEMBER") {
    return { ...rest, public_latitude: null, public_longitude: null };
  }
  return rest;
}

export function sanitizePublicCountry(country: RegistryCountry): RegistryCountry {
  return country;
}

export interface CreateNodeInput {
  node_code: string;
  node_type: NodeType;
  country_id?: string | null;
  parent_node_id?: string | null;
  display_name: string;
  description?: string | null;
  visibility?: RegistryVisibility;
  public_latitude?: number | null;
  public_longitude?: number | null;
}

export function validateCreateNodeInput(
  raw: unknown,
): { ok: true; data: CreateNodeInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Request body must be a JSON object" };
  }
  const input = raw as Record<string, unknown>;
  if (!isNodeCode(input.node_code)) {
    return { ok: false, error: "node_code must match ^C1-[A-Z0-9][A-Z0-9-]{2,62}$" };
  }
  if (typeof input.node_type !== "string" || !VALID_NODE_TYPES.includes(input.node_type as NodeType)) {
    return { ok: false, error: "Invalid node_type" };
  }
  if (typeof input.display_name !== "string" || input.display_name.trim().length < 1 || input.display_name.trim().length > 160) {
    return { ok: false, error: "display_name must be between 1 and 160 characters" };
  }
  if (input.country_id !== undefined && input.country_id !== null && !isUuid(input.country_id)) {
    return { ok: false, error: "country_id must be a valid UUID" };
  }
  if (input.parent_node_id !== undefined && input.parent_node_id !== null && !isUuid(input.parent_node_id)) {
    return { ok: false, error: "parent_node_id must be a valid UUID" };
  }
  if (input.description !== undefined && input.description !== null && (typeof input.description !== "string" || input.description.length > 2000)) {
    return { ok: false, error: "description must be 2000 characters or fewer" };
  }
  const visibility = (input.visibility ?? "PRIVATE") as RegistryVisibility;
  if (!VALID_VISIBILITIES.includes(visibility)) {
    return { ok: false, error: "Invalid visibility" };
  }

  const coords = validateCoordinatePair(input.public_latitude, input.public_longitude);
  if (!coords.ok) return coords;
  if (input.node_type === "MEMBER" && (coords.latitude !== null || coords.longitude !== null)) {
    return { ok: false, error: "MEMBER nodes must not publish coordinates" };
  }

  return {
    ok: true,
    data: {
      node_code: input.node_code,
      node_type: input.node_type as NodeType,
      country_id: (input.country_id as string | null | undefined) ?? null,
      parent_node_id: (input.parent_node_id as string | null | undefined) ?? null,
      display_name: input.display_name.trim(),
      description: (input.description as string | null | undefined) ?? null,
      visibility,
      public_latitude: coords.latitude,
      public_longitude: coords.longitude,
    },
  };
}

export interface SubmitAttestationInput {
  attestation_type: AttestationType;
  public_key_fingerprint: string | null;
  evidence_sha256: string | null;
  expires_at: string | null;
}

export function validateAttestationInput(raw: unknown):
  | { ok: true; data: SubmitAttestationInput }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Request body must be a JSON object" };
  }
  const input = raw as Record<string, unknown>;
  if ("private_key" in input || "privateKey" in input || "secret_key" in input) {
    return { ok: false, error: "Private cryptographic keys must never be submitted" };
  }
  if (typeof input.attestation_type !== "string" || !VALID_ATTESTATION_TYPES.includes(input.attestation_type as AttestationType)) {
    return { ok: false, error: "Invalid attestation_type" };
  }
  if (input.public_key_fingerprint !== undefined && input.public_key_fingerprint !== null) {
    if (typeof input.public_key_fingerprint !== "string" || !FINGERPRINT_RE.test(input.public_key_fingerprint)) {
      return { ok: false, error: "public_key_fingerprint must be 32-128 lowercase hex characters" };
    }
  }
  if (input.evidence_sha256 !== undefined && input.evidence_sha256 !== null) {
    if (typeof input.evidence_sha256 !== "string" || !SHA256_RE.test(input.evidence_sha256)) {
      return { ok: false, error: "evidence_sha256 must be 64 lowercase hex characters" };
    }
  }
  if (input.expires_at !== undefined && input.expires_at !== null) {
    if (typeof input.expires_at !== "string" || Number.isNaN(Date.parse(input.expires_at))) {
      return { ok: false, error: "expires_at must be a valid ISO timestamp" };
    }
  }

  return {
    ok: true,
    data: {
      attestation_type: input.attestation_type as AttestationType,
      public_key_fingerprint: (input.public_key_fingerprint as string | null | undefined) ?? null,
      evidence_sha256: (input.evidence_sha256 as string | null | undefined) ?? null,
      expires_at: (input.expires_at as string | null | undefined) ?? null,
    },
  };
}

export interface SubmitTelemetryInput {
  metric_code: string;
  metric_value: number;
  metric_unit: string;
  observed_at: string;
  quality_status: QualityStatus;
  signature_reference: string | null;
}

export function validateTelemetryInput(raw: unknown):
  | { ok: true; data: SubmitTelemetryInput }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Request body must be a JSON object" };
  }
  const input = raw as Record<string, unknown>;
  if (typeof input.metric_code !== "string" || !CODE_TOKEN_RE.test(input.metric_code)) {
    return { ok: false, error: "metric_code must match ^[A-Z0-9][A-Z0-9_.-]{1,79}$" };
  }
  if (typeof input.metric_value !== "number" || !Number.isFinite(input.metric_value)) {
    return { ok: false, error: "metric_value must be a finite number" };
  }
  if (typeof input.metric_unit !== "string" || input.metric_unit.trim().length < 1 || input.metric_unit.trim().length > 32) {
    return { ok: false, error: "metric_unit must be between 1 and 32 characters" };
  }
  if (typeof input.observed_at !== "string" || Number.isNaN(Date.parse(input.observed_at))) {
    return { ok: false, error: "observed_at must be a valid ISO timestamp" };
  }
  const qualityStatus = (input.quality_status ?? "UNVERIFIED") as QualityStatus;
  if (!VALID_QUALITY_STATUSES.includes(qualityStatus)) {
    return { ok: false, error: "Invalid quality_status" };
  }
  if (input.signature_reference !== undefined && input.signature_reference !== null) {
    if (typeof input.signature_reference !== "string" || input.signature_reference.length > 512) {
      return { ok: false, error: "signature_reference must be 512 characters or fewer" };
    }
  }

  return {
    ok: true,
    data: {
      metric_code: input.metric_code,
      metric_value: input.metric_value,
      metric_unit: input.metric_unit.trim(),
      observed_at: input.observed_at,
      quality_status: qualityStatus,
      signature_reference: (input.signature_reference as string | null | undefined) ?? null,
    },
  };
}
