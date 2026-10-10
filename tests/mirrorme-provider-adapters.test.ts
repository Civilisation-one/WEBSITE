import assert from "node:assert/strict";
import test from "node:test";
import { createHttpModelAdapter, ProviderAdapterError, type HttpProviderId } from "../lib/mirrorme-provider-adapters";
import type { ModelInvocation } from "../lib/mirrorme-orchestration-contract.v1";

const input: ModelInvocation = {
  task: "Review a design",
  stage: "critic",
  instruction: "Critically challenge the proposal.",
  priorOutputs: { reasoning: "Proposed answer", research: "Evidence was not retrieved." },
  signal: new AbortController().signal,
};

const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "content-type": "application/json" },
});

const cases: Array<{ provider: HttpProviderId; body: unknown; baseUrl?: string; apiKey?: string }> = [
  { provider: "openai", apiKey: "server-key", body: { choices: [{ message: { content: "OpenAI result" } }] } },
  { provider: "xai", apiKey: "server-key", body: { choices: [{ message: { content: "xAI result" } }] } },
  { provider: "deepseek", apiKey: "server-key", body: { choices: [{ message: { content: "DeepSeek result" } }] } },
  { provider: "compatible", baseUrl: "https://models.example.test/v1/chat/completions", body: { choices: [{ message: { content: "Compatible result" } }] } },
  { provider: "anthropic", apiKey: "server-key", body: { content: [{ type: "text", text: "Anthropic result" }] } },
  { provider: "gemini", apiKey: "server-key", body: { candidates: [{ content: { parts: [{ text: "Gemini result" }] } }] } },
  { provider: "ollama", baseUrl: "http://127.0.0.1:11434", body: { message: { content: "Ollama result" } } },
];

for (const item of cases) {
  test(`normalizes ${item.provider} response behind provider-neutral adapter`, async () => {
    let requestedUrl = "";
    let requestHeaders: HeadersInit | undefined;
    const adapter = createHttpModelAdapter({
      provider: item.provider,
      model: "test-model",
      apiKey: item.apiKey,
      baseUrl: item.baseUrl,
      fetchImpl: async (url, init) => {
        requestedUrl = String(url);
        requestHeaders = init?.headers;
        return response(item.body);
      },
    });
    const result = await adapter.invoke(input);
    assert.equal(result.provider, item.provider);
    assert.equal(result.model, "test-model");
    assert.match(result.text, /result$/);
    assert.ok(requestedUrl.startsWith("http"));
    const serializedHeaders = JSON.stringify(requestHeaders ?? {});
    if (item.apiKey) assert.ok(serializedHeaders.includes(item.apiKey));
  });
}

test("does not put prior model output in the system instruction field", async () => {
  let payload: Record<string, unknown> | undefined;
  const adapter = createHttpModelAdapter({
    provider: "openai",
    model: "test-model",
    apiKey: "server-key",
    fetchImpl: async (_url, init) => {
      payload = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return response({ choices: [{ message: { content: "Critique complete" } }] });
    },
  });
  await adapter.invoke(input);
  const messages = payload?.messages as Array<{ role: string; content: string }>;
  assert.equal(messages[0].role, "system");
  assert.equal(messages[1].role, "user");
  assert.match(messages[1].content, /Proposed answer/);
});

test("rejects untrusted plain HTTP compatible endpoint", () => {
  assert.throws(() => createHttpModelAdapter({
    provider: "compatible",
    model: "test-model",
    baseUrl: "http://models.example.test/v1/chat/completions",
  }), (error: unknown) => error instanceof ProviderAdapterError && error.code === "INVALID_ENDPOINT");
});

test("rejects remote provider without server-side key", () => {
  assert.throws(() => createHttpModelAdapter({
    provider: "openai",
    model: "test-model",
  }), (error: unknown) => error instanceof ProviderAdapterError && error.code === "NOT_CONFIGURED");
});

test("maps provider failures to sanitized errors", async () => {
  const adapter = createHttpModelAdapter({
    provider: "openai",
    model: "test-model",
    apiKey: "secret-must-not-leak",
    fetchImpl: async () => response({ error: "raw vendor details" }, 401),
  });
  await assert.rejects(adapter.invoke(input), (error: unknown) => {
    assert.ok(error instanceof ProviderAdapterError);
    assert.equal(error.code, "HTTP_ERROR");
    assert.equal(error.message.includes("secret-must-not-leak"), false);
    assert.equal(error.message.includes("raw vendor details"), false);
    return true;
  });
});
