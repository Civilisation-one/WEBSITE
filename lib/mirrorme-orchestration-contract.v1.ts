/**
 * MirrorME multi-model orchestration contract v1.
 *
 * This is a server-side contract. Provider credentials and raw prompts must
 * never be added to the public audit shape.
 */
export const MIRRORME_ORCHESTRATION_SCHEMA = "c1.mirrorme.orchestration.v1" as const;

export const orchestrationStages = [
  "reasoning",
  "research",
  "critic",
  "verification",
  "synthesis",
] as const;

export type OrchestrationStage = (typeof orchestrationStages)[number];
export type ExecutionMode = "sequential" | "parallel-research" | "independent-first-pass";
export type VerificationStatus =
  | "not-run"
  | "model-review-only"
  | "deterministic-checks-passed"
  | "independently-verified";

export type ModelRoute = {
  provider: string;
  model: string;
};

export type StageOutcome = {
  stage: OrchestrationStage;
  provider: string;
  model: string;
  status: "completed" | "failed" | "timed-out" | "skipped";
  startedAt: string;
  durationMs: number;
  outputHash?: string;
  errorCode?: string;
  /** Deliberately excludes prompt, output text, keys, and provider response bodies. */
  usage?: { inputTokens?: number; outputTokens?: number; estimatedCostUsd?: number };
};

export type OrchestrationAudit = {
  schemaVersion: typeof MIRRORME_ORCHESTRATION_SCHEMA;
  orchestrationId: string;
  mode: ExecutionMode;
  outcomes: StageOutcome[];
  verification: VerificationStatus;
  unresolvedUncertainty: string[];
  fallback: "none" | "explicit-local-fallback";
  authority: "ADVISORY_ONLY";
  executionPerformed: false;
};

export type ModelInvocation = {
  task: string;
  stage: OrchestrationStage;
  instruction: string;
  priorOutputs: Partial<Record<OrchestrationStage, string>>;
  signal: AbortSignal;
};

export type ModelInvocationResult = {
  text: string;
  provider: string;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
  estimatedCostUsd?: number;
};

/** Provider adapters normalize vendor APIs behind this single contract. */
export interface ModelAdapter {
  readonly provider: string;
  readonly model: string;
  invoke(input: ModelInvocation): Promise<ModelInvocationResult>;
}

export type OrchestrationRequest = {
  task: string;
  mode: ExecutionMode;
  routes: Record<OrchestrationStage, ModelRoute>;
  deadlineMs: number;
  perStageTimeoutMs: number;
  maxEstimatedCostUsd: number;
  maxOutputCharacters: number;
};

export type OrchestrationResponse = {
  schemaVersion: typeof MIRRORME_ORCHESTRATION_SCHEMA;
  answer: string;
  /** Task result available to the caller; raw outputs stay out of the audit record. */
  stageOutputs: Partial<Record<OrchestrationStage, string>>;
  audit: OrchestrationAudit;
};
