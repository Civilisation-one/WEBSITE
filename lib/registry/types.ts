export type CountryClassification = "COUNTRY" | "TERRITORY" | "DISPUTED" | "OTHER";

export type NodeType =
  | "CAPITAL"
  | "MEMBER"
  | "INSTITUTION"
  | "RESEARCH"
  | "INFRASTRUCTURE"
  | "OBSERVER"
  | "GOVERNANCE"
  | "CENTRE";

export type LifecycleStatus =
  | "DRAFT"
  | "PENDING"
  | "ACTIVE"
  | "SUSPENDED"
  | "RETIRED";

export type CountryVerificationStatus =
  | "UNVERIFIED"
  | "PENDING_REVIEW"
  | "VERIFIED"
  | "REJECTED"
  | "EXPIRED";

export type NodeVerificationStatus = CountryVerificationStatus | "REVOKED";

export type RegistryVisibility = "PUBLIC" | "MEMBERS" | "PRIVATE";

export type AttestationType =
  | "IDENTITY"
  | "OWNERSHIP"
  | "INSTITUTIONAL"
  | "KEY_CONTROL"
  | "INFRASTRUCTURE";

export type AttestationStatus =
  | "PENDING"
  | "VALID"
  | "REJECTED"
  | "EXPIRED"
  | "REVOKED";

export type QualityStatus =
  | "LIVE"
  | "STALE"
  | "UNAVAILABLE"
  | "SIMULATED"
  | "ESTIMATED"
  | "PARTIAL"
  | "INVALID"
  | "UNVERIFIED";

export type RegistryRole =
  | "PUBLIC_READER"
  | "MEMBER"
  | "NODE_OPERATOR"
  | "VERIFIER"
  | "REGISTRY_ADMIN"
  | "SECURITY_AUDITOR";

export interface RegistryActor {
  userId: string;
  role: RegistryRole;
  isModelActor?: boolean;
}

export interface RegistrySource {
  id: string;
  provider: string;
  dataset_identifier: string;
  source_uri: string | null;
  source_version: string | null;
  retrieved_at: string | null;
  content_sha256: string | null;
  methodology: string | null;
  is_public: boolean;
  created_at: string;
}

export interface RegistryCountry {
  id: string;
  iso2: string;
  iso3: string;
  numeric_code: string | null;
  name: string;
  official_name: string | null;
  region: string | null;
  subregion: string | null;
  capital_name: string | null;
  capital_latitude: number | null;
  capital_longitude: number | null;
  classification: CountryClassification;
  source_id: string | null;
  verification_status: CountryVerificationStatus;
  created_at: string;
  updated_at: string;
}

export interface RegistryNode {
  id: string;
  node_code: string;
  node_type: NodeType;
  country_id: string | null;
  parent_node_id: string | null;
  display_name: string;
  description: string | null;
  operator_id: string | null;
  lifecycle_status: LifecycleStatus;
  verification_status: NodeVerificationStatus;
  visibility: RegistryVisibility;
  public_latitude: number | null;
  public_longitude: number | null;
  created_at: string;
  updated_at: string;
}

export type PublicRegistryNode = Omit<RegistryNode, "operator_id">;

export interface NodeCapability {
  id: string;
  node_id: string;
  capability_code: string;
  capability_value: unknown;
  measurement_unit: string | null;
  source_id: string | null;
  verification_status: CountryVerificationStatus;
  recorded_at: string;
}

export interface NodeAttestation {
  id: string;
  node_id: string;
  attestation_type: AttestationType;
  public_key_fingerprint: string | null;
  issuer_user_id: string | null;
  source_id: string | null;
  evidence_sha256: string | null;
  issued_at: string;
  expires_at: string | null;
  revoked_at: string | null;
  status: AttestationStatus;
}

export interface NodeTelemetry {
  id: string;
  node_id: string;
  metric_code: string;
  metric_value: number;
  metric_unit: string;
  observed_at: string;
  received_at: string;
  source_id: string | null;
  quality_status: QualityStatus;
  signature_reference: string | null;
}

export interface RegistryAuditEvent {
  id: number;
  entity_type: "COUNTRY" | "NODE";
  entity_id: string;
  actor_id: string | null;
  action: "INSERT" | "UPDATE";
  previous_hash: string | null;
  event_hash: string;
  event_payload: Record<string, unknown>;
  created_at: string;
}
