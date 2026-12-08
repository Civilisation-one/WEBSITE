import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import {
  canApproveVerification,
  canCreateNode,
  canSuspendNode,
  canUpdateNode,
} from "../lib/registry/permissions";
import type { RegistryActor, RegistryNode } from "../lib/registry/types";
import {
  sanitizePublicNode,
  validateAttestationInput,
  validateCountryDataset,
  validateCreateNodeInput,
  validateTelemetryInput,
} from "../lib/registry/validation";
import { resolveRegistryRole } from "../app/api/v1/_auth";
import { POST as postNodes } from "../app/api/v1/nodes/route";
import { GET as getCountry } from "../app/api/v1/countries/[iso2]/route";
import { GET as getRegistry } from "../app/api/v1/registry/route";

const BASE_NODE: RegistryNode = {
  id: "11111111-1111-4111-8111-111111111111",
  node_code: "C1-HR-CENTRE-01",
  node_type: "CENTRE",
  country_id: "22222222-2222-4222-8222-222222222222",
  parent_node_id: null,
  display_name: "Zagreb Orchestration Node",
  description: "Canonical test node",
  operator_id: "33333333-3333-4333-8333-333333333333",
  lifecycle_status: "ACTIVE",
  verification_status: "UNVERIFIED",
  visibility: "PUBLIC",
  public_latitude: 45.815,
  public_longitude: 15.9819,
  created_at: "2026-12-06T10:00:00Z",
  updated_at: "2026-12-06T10:00:00Z",
};

test("validateCountryDataset accepts valid ISO 3166 records and rejects duplicates", () => {
  const result = validateCountryDataset([
    {
      iso2: "HR",
      iso3: "HRV",
      numeric_code: "191",
      name: "Croatia",
      capital_name: "Zagreb",
      capital_latitude: 45.815,
      capital_longitude: 15.9819,
    },
    {
      iso2: "HR",
      iso3: "HRX",
      numeric_code: "192",
      name: "Duplicate ISO2",
    },
    {
      iso2: "SI",
      iso3: "SVN",
      numeric_code: "705",
      name: "Slovenia",
      capital_latitude: 95,
      capital_longitude: 14.5,
    },
  ]);

  assert.equal(result.valid.length, 1);
  assert.equal(result.valid[0].iso2, "HR");
  assert.equal(result.errors.length, 2);
});

test("sanitizePublicNode enforces privacy for MEMBER and non-public nodes", () => {
  const memberPublic: RegistryNode = {
    ...BASE_NODE,
    node_type: "MEMBER",
    public_latitude: 45.8,
    public_longitude: 15.9,
  };
  const sanitizedMember = sanitizePublicNode(memberPublic);
  assert.ok(sanitizedMember);
  assert.equal("operator_id" in sanitizedMember, false);
  assert.equal(sanitizedMember.public_latitude, null);
  assert.equal(sanitizedMember.public_longitude, null);

  const privateNode: RegistryNode = { ...BASE_NODE, visibility: "PRIVATE" };
  assert.equal(sanitizePublicNode(privateNode), null);

  const pendingNode: RegistryNode = { ...BASE_NODE, lifecycle_status: "PENDING" };
  assert.equal(sanitizePublicNode(pendingNode), null);
});

test("permissions prevent self-approval and model-generated approval", () => {
  const operatorVerifier: RegistryActor = {
    userId: BASE_NODE.operator_id!,
    role: "VERIFIER",
  };
  assert.equal(canApproveVerification(operatorVerifier, BASE_NODE), false);

  const independentVerifier: RegistryActor = {
    userId: "44444444-4444-4444-8444-444444444444",
    role: "VERIFIER",
  };
  assert.equal(canApproveVerification(independentVerifier, BASE_NODE), true);

  const modelActor: RegistryActor = {
    userId: "55555555-5555-4555-8555-555555555555",
    role: "REGISTRY_ADMIN",
    isModelActor: true,
  };
  assert.equal(canApproveVerification(modelActor, BASE_NODE), false);
  assert.equal(canCreateNode(modelActor), false);
  assert.equal(canUpdateNode(modelActor, BASE_NODE), false);
  assert.equal(canSuspendNode(modelActor), false);
});

test("validation rejects private keys in attestations and coordinates on MEMBER nodes", () => {
  const memberNode = validateCreateNodeInput({
    node_code: "C1-MEM-001",
    node_type: "MEMBER",
    display_name: "Member Alpha",
    public_latitude: 45.8,
    public_longitude: 15.9,
  });
  assert.equal(memberNode.ok, false);

  const badAttestation = validateAttestationInput({
    attestation_type: "KEY_CONTROL",
    private_key: "should-never-be-accepted",
  });
  assert.equal(badAttestation.ok, false);

  const goodTelemetry = validateTelemetryInput({
    metric_code: "UPTIME_RATIO",
    metric_value: 0.999,
    metric_unit: "ratio",
    observed_at: "2026-12-06T12:00:00Z",
    quality_status: "LIVE",
  });
  assert.equal(goodTelemetry.ok, true);
});

test("POST /api/v1/nodes rejects unauthenticated requests with 401", async () => {
  const req = new NextRequest("http://localhost:3000/api/v1/nodes", {
    method: "POST",
    body: JSON.stringify({
      node_code: "C1-INFRA-001",
      node_type: "INFRASTRUCTURE",
      display_name: "Test Node",
    }),
  });
  const res = await postNodes(req);
  assert.equal(res.status, 401);
});

test("GET /api/v1/countries/[iso2] rejects invalid ISO2 with 400", async () => {
  const req = new NextRequest("http://localhost:3000/api/v1/countries/INVALID");
  const res = await getCountry(req, { params: Promise.resolve({ iso2: "INVALID" }) });
  assert.equal(res.status, 400);
});

test("GET /api/v1/registry publishes C1-WEB-V2-001 contract without fabricating counts", async () => {
  const res = await getRegistry();
  assert.equal(res.status, 200);
  const body = (await res.json()) as {
    specification: string;
    databaseStatus: string;
    countryCount: number | null;
  };
  assert.equal(body.specification, "C1-WEB-V2-001");
  assert.equal(body.databaseStatus, "UNAVAILABLE");
  assert.equal(body.countryCount, null);
});

test("resolveRegistryRole reads valid server app_metadata roles and falls back safely", () => {
  assert.equal(
    resolveRegistryRole({ app_metadata: { registry_role: "VERIFIER" } }, "NODE_OPERATOR"),
    "VERIFIER",
  );
  assert.equal(
    resolveRegistryRole({ app_metadata: { role: "REGISTRY_ADMIN" } }, "MEMBER"),
    "REGISTRY_ADMIN",
  );
  assert.equal(
    resolveRegistryRole({ app_metadata: { registry_role: "SUPERUSER" } }, "NODE_OPERATOR"),
    "NODE_OPERATOR",
  );
  assert.equal(resolveRegistryRole({}, "MEMBER"), "MEMBER");
});
