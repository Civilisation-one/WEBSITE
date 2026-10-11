import assert from "node:assert/strict";
import test from "node:test";
import { resolveMirrorMeStageRoutes } from "../lib/mirrorme-server-orchestration";

const stageVars = [
  "MIRRORME_DEFAULT_PROVIDER",
  "MIRRORME_REASONING_PROVIDER", "MIRRORME_REASONING_MODEL",
  "MIRRORME_RESEARCH_PROVIDER", "MIRRORME_RESEARCH_MODEL",
  "MIRRORME_CRITIC_PROVIDER", "MIRRORME_CRITIC_MODEL",
  "MIRRORME_VERIFICATION_PROVIDER", "MIRRORME_VERIFICATION_MODEL",
  "MIRRORME_SYNTHESIS_PROVIDER", "MIRRORME_SYNTHESIS_MODEL",
];

function withCleanRoutes(run: () => void) {
  const previous = new Map(stageVars.map((key) => [key, process.env[key]]));
  for (const key of stageVars) delete process.env[key];
  try { run(); }
  finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
}

test("server routing requires explicit provider configuration", () => {
  withCleanRoutes(() => {
    assert.throws(() => resolveMirrorMeStageRoutes(), /explicit provider/);
  });
});

test("server routing accepts distinct administrator-configured model routes", () => {
  withCleanRoutes(() => {
    process.env.MIRRORME_REASONING_PROVIDER = "openai";
    process.env.MIRRORME_RESEARCH_PROVIDER = "gemini";
    process.env.MIRRORME_CRITIC_PROVIDER = "anthropic";
    process.env.MIRRORME_VERIFICATION_PROVIDER = "openai";
    process.env.MIRRORME_SYNTHESIS_PROVIDER = "xai";
    const routes = resolveMirrorMeStageRoutes();
    assert.equal(routes.reasoning.provider, "openai");
    assert.equal(routes.research.provider, "gemini");
    assert.equal(routes.critic.provider, "anthropic");
    assert.equal(routes.synthesis.provider, "xai");
  });
});

test("server routing rejects a single repeated provider/model route", () => {
  withCleanRoutes(() => {
    process.env.MIRRORME_DEFAULT_PROVIDER = "openai";
    assert.throws(() => resolveMirrorMeStageRoutes(), /at least two distinct/);
  });
});

test("server routing rejects unsupported provider names", () => {
  withCleanRoutes(() => {
    process.env.MIRRORME_DEFAULT_PROVIDER = "browser-controlled-endpoint";
    assert.throws(() => resolveMirrorMeStageRoutes(), /provider configuration is invalid/);
  });
});
