import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { POST } from "../app/api/mirrorme/route";

// This file exercises provider routing in the explicitly enabled local test prototype.
process.env.MIRRORME_ALLOW_LOCAL_PROTOTYPE = "true";

const memory = {
  schemaVersion: "c1.mirrorme.memory.v1",
  profileId: "demo-profile", name: "Demo", location: "UK", dreamGoal: "Learn engineering",
  milestone90Days: "Ship a prototype", obstacle: "Limited time", revision: 1,
  createdAt: "2026-09-27T00:00:00Z", updatedAt: "2026-09-27T00:00:00Z",
  consentedAt: "2026-09-27T00:00:00Z",
};

function request(provider: string, key?: string, consent = true) {
  return new NextRequest("http://localhost:3000/api/mirrorme", {
    method: "POST",
    headers: {
      origin: "http://localhost:3000",
      "content-type": "application/json",
      "x-mirrorme-provider": provider,
      ...(key ? { "x-mirrorme-provider-key": key } : {}),
    },
    body: JSON.stringify({
      schemaVersion: "c1.mirrorme.router.request.v1",
      session: { sessionId: "demo-session" },
      memory,
      messages: [{ role: "user", content: "What is my next step?" }],
      ...(consent ? { providerProcessingConsent: true } : {}),
    }),
  });
}

const cases = [
  { provider: "openai", host: "api.openai.com", reply: { output: [{ content: [{ type: "output_text", text: "OpenAI reply" }] }] }, expected: "OpenAI reply" },
  { provider: "anthropic", host: "api.anthropic.com", reply: { content: [{ type: "text", text: "Anthropic reply" }] }, expected: "Anthropic reply" },
  { provider: "gemini", host: "generativelanguage.googleapis.com", reply: { candidates: [{ content: { parts: [{ text: "Gemini reply" }] } }] }, expected: "Gemini reply" },
  { provider: "xai", host: "api.x.ai", reply: { choices: [{ message: { content: "xAI reply" } }] }, expected: "xAI reply" },
  { provider: "deepseek", host: "api.deepseek.com", reply: { choices: [{ message: { content: "DeepSeek reply" } }] }, expected: "DeepSeek reply" },
  { provider: "local", host: "127.0.0.1", reply: { message: { content: "Ollama reply" } }, expected: "Ollama reply" },
];

test("each selected provider uses its own endpoint and records a real provider response", async (t) => {
  for (const entry of cases) {
    await t.test(entry.provider, async (caseTest) => {
      if (entry.provider === "local") process.env.OLLAMA_BASE_URL = "http://127.0.0.1:11434";
      const outgoing: Array<{ url: string; init: RequestInit }> = [];
      caseTest.mock.method(globalThis, "fetch", async (url: string | URL | Request, init?: RequestInit) => {
        outgoing.push({ url: String(url), init: init ?? {} });
        return Response.json(entry.reply);
      });
      try {
        const response = await POST(request(entry.provider, entry.provider === "local" ? undefined : "test-api-key"));
        const result = await response.json();
        assert.equal(response.status, 200);
        assert.equal(result.audit.route.providerMode, entry.provider);
        assert.equal(result.message, entry.expected);
        assert.equal(outgoing.length, 1);
        assert.equal(new URL(outgoing[0].url).hostname, entry.host);
        assert.equal(outgoing[0].init.method, "POST");
        if (entry.provider === "anthropic") assert.equal((outgoing[0].init.headers as Record<string, string>)["anthropic-version"], "2023-06-01");
        if (entry.provider === "local") assert.equal(JSON.parse(String(outgoing[0].init.body)).stream, false);
      } finally {
        if (entry.provider === "local") delete process.env.OLLAMA_BASE_URL;
      }
    });
  }
});

test("bad key and missing configuration return explicit provider errors", async (t) => {
  await t.test("rejected key", async (caseTest) => {
    caseTest.mock.method(globalThis, "fetch", async () => Response.json({}, { status: 401 }));
    const response = await POST(request("anthropic", "invalid-test-key"));
    assert.equal(response.status, 502);
    const result = await response.json();
    assert.equal(result.code, "PROVIDER_AUTH_FAILED");
    assert.equal(result.provider, "anthropic");
    assert.doesNotMatch(result.error, /invalid-test-key/);
  });
  await t.test("missing key", async () => {
    const response = await POST(request("gemini"));
    assert.equal(response.status, 503);
    const result = await response.json();
    assert.equal(result.code, "PROVIDER_NOT_CONFIGURED");
  });
});

test("a configured provider is not called without explicit processing consent", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls += 1;
    return Response.json({});
  });
  const response = await POST(request("anthropic", "test-api-key", false));
  assert.equal(response.status, 403);
  const result = await response.json();
  assert.equal(result.code, "PROVIDER_PROCESSING_CONSENT_REQUIRED");
  assert.equal(calls, 0);
});
