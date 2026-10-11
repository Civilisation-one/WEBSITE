import assert from "node:assert/strict";
import test from "node:test";
import { consumeMirrorMeRateLimit, resetLocalMirrorMeRateLimitsForTests } from "../lib/mirrorme-request-security";

function restoreEnv(name: string, value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

test("production rate limiting fails closed when distributed store is missing", async () => {
  const previousUrl = process.env.UPSTASH_REDIS_REST_URL;
  const previousToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  try {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    assert.equal(await consumeMirrorMeRateLimit("user:test", { production: true }), "unavailable");
  } finally {
    restoreEnv("UPSTASH_REDIS_REST_URL", previousUrl);
    restoreEnv("UPSTASH_REDIS_REST_TOKEN", previousToken);
  }
});

test("distributed rate limiting hashes identity and denies requests over the limit", async () => {
  const previousUrl = process.env.UPSTASH_REDIS_REST_URL;
  const previousToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  let count = 0;
  const requests: Array<{ url: string; body: unknown }> = [];
  try {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.test";
    process.env.UPSTASH_REDIS_REST_TOKEN = "test-secret";
    const fetchImpl: typeof fetch = async (input, init) => {
      requests.push({ url: String(input), body: JSON.parse(String(init?.body)) });
      count += 1;
      return new Response(JSON.stringify({ result: count }), { status: 200, headers: { "content-type": "application/json" } });
    };
    for (let i = 0; i < 10; i++) assert.equal(await consumeMirrorMeRateLimit("user:123", { fetchImpl, production: true }), "allowed");
    assert.equal(await consumeMirrorMeRateLimit("user:123", { fetchImpl, production: true }), "limited");
    assert.equal(requests.length, 11);
    assert.equal(requests[0].url, "https://redis.example.test/");
    assert.match(JSON.stringify(requests[0].body), /mirrorme:rate:v1:/);
    assert.doesNotMatch(JSON.stringify(requests[0].body), /user:123/);
  } finally {
    restoreEnv("UPSTASH_REDIS_REST_URL", previousUrl);
    restoreEnv("UPSTASH_REDIS_REST_TOKEN", previousToken);
    resetLocalMirrorMeRateLimitsForTests();
  }
});

test("distributed rate limiting fails closed on store errors", async () => {
  const previousUrl = process.env.UPSTASH_REDIS_REST_URL;
  const previousToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  try {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.test";
    process.env.UPSTASH_REDIS_REST_TOKEN = "test-secret";
    const fetchImpl: typeof fetch = async () => new Response("{}", { status: 503 });
    assert.equal(await consumeMirrorMeRateLimit("user:123", { fetchImpl, production: true }), "unavailable");
  } finally {
    restoreEnv("UPSTASH_REDIS_REST_URL", previousUrl);
    restoreEnv("UPSTASH_REDIS_REST_TOKEN", previousToken);
  }
});

test("distributed rate limiting refuses a plaintext Redis endpoint", async () => {
  const previousUrl = process.env.UPSTASH_REDIS_REST_URL;
  const previousToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  try {
    process.env.UPSTASH_REDIS_REST_URL = "http://redis.example.test";
    process.env.UPSTASH_REDIS_REST_TOKEN = "test-secret";
    let called = false;
    const fetchImpl: typeof fetch = async () => {
      called = true;
      return new Response(JSON.stringify({ result: 1 }), { status: 200 });
    };
    assert.equal(await consumeMirrorMeRateLimit("user:123", { fetchImpl, production: true }), "unavailable");
    assert.equal(called, false);
  } finally {
    restoreEnv("UPSTASH_REDIS_REST_URL", previousUrl);
    restoreEnv("UPSTASH_REDIS_REST_TOKEN", previousToken);
  }
});
