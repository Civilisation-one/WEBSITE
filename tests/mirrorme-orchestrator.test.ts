import assert from "node:assert/strict";
import test from "node:test";
import { orchestrateMirrorMe, OrchestrationError } from "../lib/mirrorme-orchestrator";
import type { ModelAdapter, OrchestrationRequest, OrchestrationStage } from "../lib/mirrorme-orchestration-contract.v1";

const stages: OrchestrationStage[] = ["reasoning", "research", "critic", "verification", "synthesis"];
const baseRequest = (): OrchestrationRequest => ({
  task: "Check this proposal rigorously.",
  mode: "sequential",
  routes: Object.fromEntries(stages.map((stage) => [stage, { provider: "mock", model: stage }])) as OrchestrationRequest["routes"],
  deadlineMs: 2_000,
  perStageTimeoutMs: 1_000,
  maxEstimatedCostUsd: 1,
  maxOutputCharacters: 5_000,
});
function resolver(failAt?: OrchestrationStage, cost = 0) {
  const calls: Array<{ stage: OrchestrationStage; prior: Partial<Record<OrchestrationStage, string>>; instruction: string }> = [];
  const resolve = (provider: string, model: string): ModelAdapter => ({
    provider, model,
    async invoke(input) {
      calls.push({ stage: input.stage, prior: input.priorOutputs, instruction: input.instruction });
      if (input.stage === failAt) throw new Error("mock provider failure");
      return { provider, model, text: `${input.stage} output`, estimatedCostUsd: cost };
    },
  });
  return { resolve, calls };
}

test("executes distinct reasoning, research, critic, verification and synthesis stages", async () => {
  const mock = resolver();
  const result = await orchestrateMirrorMe(baseRequest(), mock.resolve);
  assert.deepEqual(result.audit.outcomes.map((outcome) => outcome.stage), stages);
  assert.equal(result.answer, "synthesis output");
  assert.equal(result.audit.verification, "model-review-only");
  assert.equal(result.audit.executionPerformed, false);
  assert.match(mock.calls.find((call) => call.stage === "critic")?.instruction ?? "", /independent critic/i);
  assert.deepEqual(mock.calls.find((call) => call.stage === "critic")?.prior, {
    reasoning: "reasoning output",
    research: "research output",
  });
  assert.equal(result.stageOutputs.reasoning, "reasoning output");
  assert.equal(result.stageOutputs.synthesis, "synthesis output");
});

test("runs reasoning and research concurrently in parallel-research mode", async () => {
  const request = baseRequest();
  request.mode = "parallel-research";
  const entered = new Set<string>();
  let release!: () => void;
  const bothEntered = new Promise<void>((resolve) => { release = resolve; });
  const resolve: (provider: string, model: string) => ModelAdapter = (provider, model) => ({
    provider, model,
    async invoke(input) {
      if (input.stage === "reasoning" || input.stage === "research") {
        entered.add(input.stage);
        if (entered.size === 2) release();
        await Promise.race([
          bothEntered,
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error("stages did not overlap")), 250)),
        ]);
      }
      return { provider, model, text: input.stage };
    },
  });
  await orchestrateMirrorMe(request, resolve);
  assert.deepEqual([...entered].sort(), ["reasoning", "research"]);
});

test("runs the independent reasoning, research, and critic first pass concurrently", async () => {
  const request = baseRequest();
  request.mode = "independent-first-pass";
  const entered = new Set<string>();
  const tasks = new Set<string>();
  let release!: () => void;
  const allEntered = new Promise<void>((resolve) => { release = resolve; });
  const resolve: (provider: string, model: string) => ModelAdapter = (provider, model) => ({
    provider, model,
    async invoke(input) {
      if (["reasoning", "research", "critic"].includes(input.stage)) {
        assert.deepEqual(input.priorOutputs, {});
        entered.add(input.stage);
        tasks.add(input.task);
        if (entered.size === 3) release();
        await Promise.race([
          allEntered,
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error("independent stages did not overlap")), 250)),
        ]);
      }
      return { provider, model, text: input.stage };
    },
  });
  await orchestrateMirrorMe(request, resolve);
  assert.deepEqual([...entered].sort(), ["critic", "reasoning", "research"]);
  assert.deepEqual([...tasks], [request.task]);
});

test("fails closed when a required stage fails", async () => {
  const mock = resolver("critic");
  await assert.rejects(orchestrateMirrorMe(baseRequest(), mock.resolve), (error: unknown) =>
    error instanceof OrchestrationError && error.code === "STAGE_FAILED");
  assert.equal(mock.calls.some((call) => call.stage === "synthesis"), false);
});

test("rejects routes without a configured adapter", async () => {
  const request = baseRequest();
  await assert.rejects(orchestrateMirrorMe(request, () => undefined), (error: unknown) =>
    error instanceof OrchestrationError && error.code === "ROUTE_NOT_CONFIGURED");
});

test("enforces estimated cost budget and does not silently fall back", async () => {
  const mock = resolver(undefined, 0.6);
  const request = baseRequest();
  request.maxEstimatedCostUsd = 0.5;
  await assert.rejects(orchestrateMirrorMe(request, mock.resolve), (error: unknown) =>
    error instanceof OrchestrationError && error.code === "BUDGET_EXCEEDED");
});

test("rejects invalid task and deadline configuration", async () => {
  const request = baseRequest();
  request.task = " ";
  await assert.rejects(orchestrateMirrorMe(request, resolver().resolve), (error: unknown) =>
    error instanceof OrchestrationError && error.code === "INVALID_REQUEST");
});
