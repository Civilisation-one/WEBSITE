import { createHash, randomUUID } from "node:crypto";
import {
  MIRRORME_ORCHESTRATION_SCHEMA,
  type ModelAdapter,
  type ModelInvocationResult,
  type OrchestrationAudit,
  type OrchestrationRequest,
  type OrchestrationResponse,
  type OrchestrationStage,
  type StageOutcome,
} from "./mirrorme-orchestration-contract.v1";

export type AdapterResolver = (provider: string, model: string) => ModelAdapter | undefined;

export class OrchestrationError extends Error {
  constructor(
    public readonly code: "ROUTE_NOT_CONFIGURED" | "BUDGET_EXCEEDED" | "STAGE_FAILED" | "DEADLINE_EXCEEDED" | "INVALID_REQUEST",
    message: string,
  ) { super(message); }
}

const instructions: Record<OrchestrationStage, string> = {
  reasoning: "REASONING STAGE: independently reconstruct the task, state assumptions, and propose a provisional answer. Do not claim research, criticism, or verification has occurred.",
  research: "RESEARCH STAGE: independently identify evidence needs, sourceable claims and uncertainty from the supplied task packet. Never invent citations. If no retrieval tool is available, explicitly say evidence was not independently retrieved.",
  critic: "INDEPENDENT CRITIC STAGE: analyse the original task and supplied evidence without seeing other agents' conclusions. Identify concrete errors, unsupported claims, counterexamples, missing assumptions, and what would change your conclusion. Do not merely rewrite or endorse another analysis.",
  verification: "VERIFICATION STAGE: check the proposal and critic's objections. Use only checks available in this stage; distinguish direct calculation/tests from model judgement. List unresolved claims; do not describe model agreement as independent verification.",
  synthesis: "SYNTHESIS GATE: produce a useful answer from the preceding stages. Resolve only disagreements supported by reasoning or checks; disclose material unresolved uncertainty and never claim external verification unless supplied as evidence.",
};

function hash(text: string) {
  return createHash("sha256").update(text).digest("hex");
}

function validateRequest(request: OrchestrationRequest) {
  if (!request.task.trim() || request.task.length > 24_000) {
    throw new OrchestrationError("INVALID_REQUEST", "Task must contain 1–24000 characters.");
  }
  if (!Number.isFinite(request.deadlineMs) || request.deadlineMs < 100 || request.deadlineMs > 120_000 ||
      !Number.isFinite(request.perStageTimeoutMs) || request.perStageTimeoutMs < 100 ||
      request.perStageTimeoutMs > request.deadlineMs ||
      !Number.isFinite(request.maxEstimatedCostUsd) || request.maxEstimatedCostUsd < 0 ||
      !Number.isInteger(request.maxOutputCharacters) || request.maxOutputCharacters < 100 ||
      request.maxOutputCharacters > 50_000) {
    throw new OrchestrationError("INVALID_REQUEST", "Orchestration limits are outside the permitted range.");
  }
  for (const stage of ["reasoning", "research", "critic", "verification", "synthesis"] as const) {
    const route = request.routes[stage];
    if (!route?.provider?.trim() || !route?.model?.trim()) {
      throw new OrchestrationError("INVALID_REQUEST", `Missing route for stage: ${stage}.`);
    }
  }
}

export async function orchestrateMirrorMe(
  request: OrchestrationRequest,
  resolveAdapter: AdapterResolver,
): Promise<OrchestrationResponse> {
  validateRequest(request);
  const orchestrationId = randomUUID();
  const startedAt = Date.now();
  const outcomes: StageOutcome[] = [];
  const outputs: Partial<Record<OrchestrationStage, string>> = {};
  let estimatedCostUsd = 0;
  const unresolvedUncertainty: string[] = [];
  const stageTimeouts = new Map<OrchestrationStage, AbortController>();

  async function runStage(stage: OrchestrationStage): Promise<string> {
    const route = request.routes[stage];
    const adapter = resolveAdapter(route.provider, route.model);
    if (!adapter || adapter.provider !== route.provider || adapter.model !== route.model) {
      throw new OrchestrationError("ROUTE_NOT_CONFIGURED", `No adapter configured for ${route.provider}/${route.model}.`);
    }
    const remaining = request.deadlineMs - (Date.now() - startedAt);
    if (remaining <= 0) throw new OrchestrationError("DEADLINE_EXCEEDED", "Orchestration deadline exceeded.");
    const controller = new AbortController();
    stageTimeouts.set(stage, controller);
    const timeoutMs = Math.min(request.perStageTimeoutMs, remaining);
    const stageStarted = Date.now();
    const timer = setTimeout(() => controller.abort(new Error("stage timeout")), timeoutMs);
    try {
      // The first-pass reasoning and research calls are independent. The critic
      // receives those proposals but is instructed to test them, not endorse them.
      const priorOutputs = stage === "reasoning" || stage === "research" ||
        (stage === "critic" && request.mode === "independent-first-pass")
        ? {}
        : { ...outputs };
      const invocation = adapter.invoke({
        task: request.task,
        stage,
        instruction: instructions[stage],
        priorOutputs,
        signal: controller.signal,
      });
      const result: ModelInvocationResult = await Promise.race([
        invocation,
        new Promise<never>((_, reject) => controller.signal.addEventListener("abort", () => reject(new Error("STAGE_TIMEOUT")), { once: true })),
      ]);
      if (!result.text.trim()) throw new Error("EMPTY_STAGE_OUTPUT");
      if (result.text.length > request.maxOutputCharacters) throw new Error("OUTPUT_LIMIT_EXCEEDED");
      const nextCost = estimatedCostUsd + (result.estimatedCostUsd ?? 0);
      if (nextCost > request.maxEstimatedCostUsd) throw new OrchestrationError("BUDGET_EXCEEDED", "Estimated model cost budget exceeded.");
      estimatedCostUsd = nextCost;
      outputs[stage] = result.text;
      outcomes.push({
        stage, provider: result.provider, model: result.model, status: "completed",
        startedAt: new Date(stageStarted).toISOString(), durationMs: Date.now() - stageStarted,
        outputHash: hash(result.text),
        usage: {
          ...(result.inputTokens === undefined ? {} : { inputTokens: result.inputTokens }),
          ...(result.outputTokens === undefined ? {} : { outputTokens: result.outputTokens }),
          ...(result.estimatedCostUsd === undefined ? {} : { estimatedCostUsd: result.estimatedCostUsd }),
        },
      });
      return result.text;
    } catch (error) {
      const timedOut = controller.signal.aborted || (error instanceof Error && error.message === "STAGE_TIMEOUT");
      outcomes.push({
        stage, provider: route.provider, model: route.model,
        status: timedOut ? "timed-out" : "failed",
        startedAt: new Date(stageStarted).toISOString(), durationMs: Date.now() - stageStarted,
        errorCode: error instanceof OrchestrationError ? error.code : timedOut ? "STAGE_TIMEOUT" : "STAGE_FAILED",
      });
      throw error instanceof OrchestrationError ? error :
        new OrchestrationError(timedOut ? "DEADLINE_EXCEEDED" : "STAGE_FAILED", `${stage} stage failed.`);
    } finally {
      clearTimeout(timer);
      stageTimeouts.delete(stage);
    }
  }

  try {
    if (request.mode === "independent-first-pass") {
      const settled = await Promise.allSettled([
        runStage("reasoning"),
        runStage("research"),
        runStage("critic"),
      ]);
      const failed = settled.find((item) => item.status === "rejected");
      if (failed?.status === "rejected") throw failed.reason;
    } else if (request.mode === "parallel-research") {
      const settled = await Promise.allSettled([runStage("reasoning"), runStage("research")]);
      const failed = settled.find((item) => item.status === "rejected");
      if (failed?.status === "rejected") throw failed.reason;
    } else {
      await runStage("reasoning");
      await runStage("research");
      await runStage("critic");
    }
    await runStage("verification");
    const synthesis = await runStage("synthesis");
    // Model review is not independent evidence; no tool-backed verification is claimed here.
    unresolvedUncertainty.push("Verification stage is model review only unless separate test/calculation/evidence artifacts are attached.");
    const audit: OrchestrationAudit = {
      schemaVersion: MIRRORME_ORCHESTRATION_SCHEMA,
      orchestrationId,
      mode: request.mode,
      outcomes: outcomes.sort((a, b) => ["reasoning", "research", "critic", "verification", "synthesis"].indexOf(a.stage) -
        ["reasoning", "research", "critic", "verification", "synthesis"].indexOf(b.stage)),
      verification: "model-review-only",
      unresolvedUncertainty,
      fallback: "none",
      authority: "ADVISORY_ONLY",
      executionPerformed: false,
    };
    return { schemaVersion: MIRRORME_ORCHESTRATION_SCHEMA, answer: synthesis, stageOutputs: { ...outputs }, audit };
  } catch (error) {
    for (const controller of stageTimeouts.values()) controller.abort(new Error("orchestration cancelled"));
    // Fail closed: do not synthesize a partial result or silently fall back to one provider.
    throw error instanceof OrchestrationError ? error :
      new OrchestrationError("STAGE_FAILED", "Orchestration stopped without producing a final answer.");
  }
}
