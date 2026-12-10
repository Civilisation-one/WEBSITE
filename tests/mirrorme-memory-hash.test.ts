import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { POST } from "../app/api/mirrorme/route";
import { mirrorMeMemoryPayloadSha256 } from "../lib/mirrorme-memory-hash";

process.env.MIRRORME_ALLOW_LOCAL_PROTOTYPE = "true";

const memory = {
  schemaVersion: "c1.mirrorme.memory.v1",
  profileId: "demo-profile", name: "Demo", location: "UK", dreamGoal: "Learn engineering",
  milestone90Days: "Ship a prototype", obstacle: "Limited time", revision: 1,
  createdAt: "2026-09-27T00:00:00Z", updatedAt: "2026-09-27T00:00:00Z",
  consentedAt: "2026-09-27T00:00:00Z",
};

test("payload hash is deterministic and ignores ids, revision and timestamps", () => {
  const a = mirrorMeMemoryPayloadSha256(memory);
  assert.match(a, /^sha256:[0-9a-f]{64}$/);
  assert.equal(a, mirrorMeMemoryPayloadSha256({ ...memory }));
  assert.equal(a, mirrorMeMemoryPayloadSha256({
    ...memory, profileId: "other", revision: 9, updatedAt: "2030-01-01T00:00:00Z",
  } as typeof memory));
});

test("payload hash changes when any approved field changes", () => {
  const base = mirrorMeMemoryPayloadSha256(memory);
  for (const field of ["name", "location", "dreamGoal", "milestone90Days", "obstacle"] as const) {
    assert.notEqual(
      mirrorMeMemoryPayloadSha256({ ...memory, [field]: `${memory[field]} (edited)` }),
      base,
      `${field} must be covered by the hash`,
    );
  }
});

test("router audit records the server-computed hash of the memory it used", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({
    schema_version: "c1.router.v1", outcome: "completed", output: { text: "Local reply" }, replayed: false,
    receipt: { receipt_ref: "rcpt_hash", selected_model_id: "ollama/llama3.2-3b", usage: {}, cost_usd: { charged: 0 }, error: null },
  }));
  process.env.MKONE_ROUTER_URL = "https://router.example";
  process.env.MKONE_ROUTER_TOKEN = "test-router-token-0123456789";
  t.after(() => { delete process.env.MKONE_ROUTER_URL; delete process.env.MKONE_ROUTER_TOKEN; });
  const response = await POST(new NextRequest("http://localhost:3000/api/mirrorme", {
    method: "POST",
    headers: {
      origin: "http://localhost:3000",
      "content-type": "application/json",
      "x-mirrorme-provider": "local",
    },
    body: JSON.stringify({
      schemaVersion: "c1.mirrorme.router.request.v1",
      session: { sessionId: "demo-session" },
      memory,
      messages: [{ role: "user", content: "What is my next step?" }],
      providerProcessingConsent: true,
    }),
  }));
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.audit.memory.payloadSha256, mirrorMeMemoryPayloadSha256(memory));
  assert.equal(result.audit.authority, "ADVISORY_ONLY");
  assert.equal(result.audit.executionPerformed, false);
});
