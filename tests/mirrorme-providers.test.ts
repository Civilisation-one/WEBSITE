import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { GET, POST } from "../app/api/mirrorme/route";

// This file exercises the single-provider path in the explicitly enabled local test prototype.
process.env.MIRRORME_ALLOW_LOCAL_PROTOTYPE = "true";

const memory = {
  schemaVersion: "c1.mirrorme.memory.v1",
  profileId: "demo-profile", name: "Demo", location: "UK", dreamGoal: "Learn engineering",
  milestone90Days: "Ship a prototype", obstacle: "Limited time", revision: 1,
  createdAt: "2026-09-27T00:00:00Z", updatedAt: "2026-09-27T00:00:00Z",
  consentedAt: "2026-09-27T00:00:00Z",
};

let clientNumber = 0;
function request(provider: string, key?: string, consent = true) {
  clientNumber += 1; // a distinct client per request keeps the shared per-IP limiter out of these tests
  return new NextRequest("http://localhost:3000/api/mirrorme", {
    method: "POST",
    headers: {
      origin: "http://localhost:3000",
      "content-type": "application/json",
      "x-real-ip": `198.51.100.${clientNumber}`,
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

function routerReply(text = "Routed reply", model = "ollama/llama3.2-3b") {
  return {
    schema_version: "c1.router.v1", outcome: "completed", output: { text }, replayed: false,
    receipt: {
      receipt_ref: "rcpt_test", selected_model_id: model,
      usage: { input_tokens: 1, output_tokens: 2 },
      cost_usd: { estimated_max: 0, observed: 0, charged: 0 }, error: null,
    },
  };
}

function withRouter(run: () => Promise<void>) {
  return async () => {
    process.env.MKONE_ROUTER_URL = "https://router.example";
    process.env.MKONE_ROUTER_TOKEN = "test-router-token-0123456789";
    try { await run(); }
    finally {
      delete process.env.MKONE_ROUTER_URL;
      delete process.env.MKONE_ROUTER_TOKEN;
    }
  };
}

const hints: Record<string, string> = {
  openai: "openai/gpt-6.1-sol",
  anthropic: "anthropic/claude-sonnet-5-5",
  gemini: "google/gemini-3.1-pro",
  xai: "xai/grok-4.7",
  deepseek: "deepseek/deepseek-v4-pro",
  local: "ollama/llama3.2-3b",
};

test("every provider selection goes only to the MKONE router, as a hint (ADR-001)", async (t) => {
  for (const [provider, hint] of Object.entries(hints)) {
    await t.test(provider, withRouter(async () => {
      const outgoing: Array<{ url: string; init: RequestInit }> = [];
      t.mock.method(globalThis, "fetch", async (url: string | URL | Request, init?: RequestInit) => {
        outgoing.push({ url: String(url), init: init ?? {} });
        return Response.json(routerReply());
      });
      const response = await POST(request(provider));
      const result = await response.json();
      assert.equal(response.status, 200);
      assert.equal(outgoing.length, 1);
      assert.equal(outgoing[0].url, "https://router.example/v1/route");
      const body = JSON.parse(String(outgoing[0].init.body));
      assert.equal(body.purpose, "mirrorme.chat");
      assert.equal(body.data_classification, "personal");
      assert.equal(body.route_hint.model_id, hint);
      assert.equal(result.message, "Routed reply");
      assert.equal(result.audit.route.providerMode, "mkone-router");
      // The audit names the model the router actually ran, not the hint.
      assert.equal(result.audit.route.model, "ollama/llama3.2-3b");
      assert.equal(result.audit.route.routerReceiptRef, "rcpt_test");
      t.mock.restoreAll();
    }));
  }
});

test("browser-supplied provider keys are always refused and never forwarded", withRouter(async () => {
  let calls = 0;
  const original = globalThis.fetch;
  globalThis.fetch = (async () => { calls += 1; return Response.json(routerReply()); }) as typeof fetch;
  try {
    const response = await POST(request("anthropic", "sk-browser-key"));
    assert.equal(response.status, 400);
    const result = await response.json();
    assert.equal(result.code, "BROWSER_PROVIDER_KEY_DISABLED");
    assert.doesNotMatch(JSON.stringify(result), /sk-browser-key/);
    assert.equal(calls, 0);
  } finally { globalThis.fetch = original; }
}));

test("router refusals are reported without leaking details", withRouter(async () => {
  const original = globalThis.fetch;
  globalThis.fetch = (async () => Response.json({
    ...routerReply(), outcome: "denied", output: null,
    receipt: { ...routerReply().receipt, error: { code: "NO_ELIGIBLE_MODEL", message: "x" } },
  })) as typeof fetch;
  try {
    const response = await POST(request("anthropic"));
    assert.equal(response.status, 503);
    assert.equal((await response.json()).code, "NO_ELIGIBLE_MODEL");
  } finally { globalThis.fetch = original; }
}));

test("without a router, non-default selections fail closed and the default uses local rules", async () => {
  let calls = 0;
  const original = globalThis.fetch;
  globalThis.fetch = (async () => { calls += 1; return Response.json({}); }) as typeof fetch;
  try {
    const refused = await POST(request("gemini"));
    assert.equal(refused.status, 503);
    assert.equal((await refused.json()).code, "ROUTER_NOT_CONFIGURED");
    const fallback = await POST(request("openai"));
    assert.equal(fallback.status, 200);
    assert.equal((await fallback.json()).audit.route.providerMode, "local-rules");
    assert.equal(calls, 0);
  } finally { globalThis.fetch = original; }
});

test("the router is not called without explicit processing consent", withRouter(async () => {
  let calls = 0;
  const original = globalThis.fetch;
  globalThis.fetch = (async () => { calls += 1; return Response.json(routerReply()); }) as typeof fetch;
  try {
    const response = await POST(request("anthropic", undefined, false));
    assert.equal(response.status, 403);
    assert.equal((await response.json()).code, "PROVIDER_PROCESSING_CONSENT_REQUIRED");
    assert.equal(calls, 0);
  } finally { globalThis.fetch = original; }
}));

test("status reports the router path and no browser key support", withRouter(async () => {
  const status = await (await GET()).json();
  assert.equal(status.routedVia, "mkone-router");
  assert.equal(status.providerConfigured, true);
  assert.equal(status.browserSessionKeySupported, false);
  assert.equal(status.dataClassification, "personal");
}));
