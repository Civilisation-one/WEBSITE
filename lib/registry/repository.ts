import type {
  NodeAttestation,
  NodeTelemetry,
  PublicRegistryNode,
  RegistryAuditEvent,
  RegistryCountry,
  RegistryNode,
} from "./types";
import {
  sanitizePublicNode,
  type CreateNodeInput,
  type SubmitAttestationInput,
  type SubmitTelemetryInput,
} from "./validation";

export class RegistryError extends Error {
  readonly code:
    | "REGISTRY_DATABASE_UNAVAILABLE"
    | "NOT_FOUND"
    | "CONFLICT"
    | "DATABASE_REQUEST_FAILED";
  readonly status: number;

  constructor(
    code:
      | "REGISTRY_DATABASE_UNAVAILABLE"
      | "NOT_FOUND"
      | "CONFLICT"
      | "DATABASE_REQUEST_FAILED",
    message: string,
    status: number,
  ) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

function getSupabaseConfig(requireServiceRole: boolean) {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const anonKey = process.env.SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const key = requireServiceRole ? serviceKey : (serviceKey ?? anonKey);

  if (!url || !key) {
    throw new RegistryError(
      "REGISTRY_DATABASE_UNAVAILABLE",
      "Global Node Registry database is not configured",
      503,
    );
  }
  return { url, key };
}

async function supabaseRest<T>(
  path: string,
  options: { method?: string; body?: unknown; requireServiceRole?: boolean } = {},
): Promise<T> {
  const { url, key } = getSupabaseConfig(Boolean(options.requireServiceRole));
  const response = await fetch(`${url}/rest/v1/${path}`, {
    method: options.method ?? "GET",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    cache: "no-store",
  });

  if (response.status === 409) {
    throw new RegistryError("CONFLICT", "Registry record conflicts with existing constraint", 409);
  }
  if (!response.ok) {
    throw new RegistryError(
      "DATABASE_REQUEST_FAILED",
      `Registry database request failed (HTTP ${response.status})`,
      502,
    );
  }
  return response.json() as Promise<T>;
}

export async function listCountries(): Promise<RegistryCountry[]> {
  return supabaseRest<RegistryCountry[]>(
    "registry_countries?select=*&order=name.asc",
  );
}

export async function getCountryByIso2(iso2: string): Promise<RegistryCountry | null> {
  const rows = await supabaseRest<RegistryCountry[]>(
    `registry_countries?iso2=eq.${encodeURIComponent(iso2)}&select=*&limit=1`,
  );
  return rows[0] ?? null;
}

export async function listPublicNodesByCountryIso2(iso2: string): Promise<{
  country: RegistryCountry | null;
  nodes: PublicRegistryNode[];
}> {
  const country = await getCountryByIso2(iso2);
  if (!country) return { country: null, nodes: [] };

  const rows = await supabaseRest<RegistryNode[]>(
    `registry_nodes?country_id=eq.${encodeURIComponent(country.id)}&visibility=eq.PUBLIC&lifecycle_status=eq.ACTIVE&select=*&order=display_name.asc`,
  );
  const nodes = rows
    .map((node) => sanitizePublicNode(node))
    .filter((node): node is PublicRegistryNode => node !== null);
  return { country, nodes };
}

export async function getNodeById(
  nodeId: string,
  requireServiceRole = false,
): Promise<RegistryNode | null> {
  const rows = await supabaseRest<RegistryNode[]>(
    `registry_nodes?id=eq.${encodeURIComponent(nodeId)}&select=*&limit=1`,
    { requireServiceRole },
  );
  return rows[0] ?? null;
}

export async function getNodeAuditHistory(nodeId: string): Promise<RegistryAuditEvent[]> {
  return supabaseRest<RegistryAuditEvent[]>(
    `registry_audit_events?entity_type=eq.NODE&entity_id=eq.${encodeURIComponent(nodeId)}&select=id,entity_type,entity_id,actor_id,action,previous_hash,event_hash,created_at&order=id.desc&limit=50`,
    { requireServiceRole: true },
  );
}

export async function createNodeProposal(
  operatorId: string,
  input: CreateNodeInput,
): Promise<RegistryNode> {
  const rows = await supabaseRest<RegistryNode[]>("registry_nodes", {
    method: "POST",
    requireServiceRole: true,
    body: {
      node_code: input.node_code,
      node_type: input.node_type,
      country_id: input.country_id ?? null,
      parent_node_id: input.parent_node_id ?? null,
      display_name: input.display_name,
      description: input.description ?? null,
      operator_id: operatorId,
      lifecycle_status: "PENDING",
      verification_status: "UNVERIFIED",
      visibility: input.visibility ?? "PRIVATE",
      public_latitude: input.public_latitude ?? null,
      public_longitude: input.public_longitude ?? null,
    },
  });
  return rows[0];
}

export async function updateNodeMetadata(
  nodeId: string,
  patch: Partial<Pick<RegistryNode, "display_name" | "description" | "visibility" | "public_latitude" | "public_longitude">>,
): Promise<RegistryNode | null> {
  const rows = await supabaseRest<RegistryNode[]>(
    `registry_nodes?id=eq.${encodeURIComponent(nodeId)}`,
    {
      method: "PATCH",
      requireServiceRole: true,
      body: patch,
    },
  );
  return rows[0] ?? null;
}

export async function submitNodeAttestation(
  nodeId: string,
  issuerUserId: string,
  input: SubmitAttestationInput,
): Promise<NodeAttestation> {
  const rows = await supabaseRest<NodeAttestation[]>("registry_node_attestations", {
    method: "POST",
    requireServiceRole: true,
    body: {
      node_id: nodeId,
      attestation_type: input.attestation_type,
      public_key_fingerprint: input.public_key_fingerprint,
      issuer_user_id: issuerUserId,
      evidence_sha256: input.evidence_sha256,
      expires_at: input.expires_at,
      status: "PENDING",
    },
  });
  return rows[0];
}

export async function submitNodeTelemetry(
  nodeId: string,
  input: SubmitTelemetryInput,
): Promise<NodeTelemetry> {
  const rows = await supabaseRest<NodeTelemetry[]>("registry_node_telemetry", {
    method: "POST",
    requireServiceRole: true,
    body: {
      node_id: nodeId,
      metric_code: input.metric_code,
      metric_value: input.metric_value,
      metric_unit: input.metric_unit,
      observed_at: input.observed_at,
      quality_status: input.quality_status,
      signature_reference: input.signature_reference,
    },
  });
  return rows[0];
}

export async function requestNodeVerification(nodeId: string): Promise<RegistryNode | null> {
  const rows = await supabaseRest<RegistryNode[]>(
    `registry_nodes?id=eq.${encodeURIComponent(nodeId)}`,
    {
      method: "PATCH",
      requireServiceRole: true,
      body: { verification_status: "PENDING_REVIEW" },
    },
  );
  return rows[0] ?? null;
}

export async function suspendNode(nodeId: string): Promise<RegistryNode | null> {
  const rows = await supabaseRest<RegistryNode[]>(
    `registry_nodes?id=eq.${encodeURIComponent(nodeId)}`,
    {
      method: "PATCH",
      requireServiceRole: true,
      body: { lifecycle_status: "SUSPENDED" },
    },
  );
  return rows[0] ?? null;
}
