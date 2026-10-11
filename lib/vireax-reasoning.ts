import type { OrchestrationStage } from "./mirrorme-orchestration-contract.v1";

export type VireaxReasoningOutputs = {
  reasoning: {
    user_claim: string;
    reasoning_map: string[];
    assumptions: string[];
    unknowns: string[];
    possible_interpretations: string[];
  };
  research: {
    claim_ledger: Array<{
      claim: string;
      status: "OBSERVED" | "DERIVED" | "HYPOTHESIS" | "SPECULATION" | "UNKNOWN" | "CONTRADICTED";
      evidence_refs: string[];
      reasoning: string;
    }>;
    source_refs: string[];
    calculation_results: string[];
    contradictions: string[];
    verification_status: "V0";
  };
  critic: {
    objections: Array<{
      objection: string;
      counterexample: string;
      severity: "low" | "medium" | "high" | "critical";
      test: string;
    }>;
    strongest_alternative: string;
    tests: string[];
  };
  verification: {
    checks_performed: string[];
    unresolved_claims: string[];
    limitations: string[];
    verification_status: "V0";
  };
  synthesis: {
    summary: string;
    recommendation: string;
    options: string[];
    tradeoffs: string[];
    sensitivity: string[];
    reversal_conditions: string[];
    known: string[];
    unknown: string[];
    assumptions: string[];
    strongest_alternative: string;
    checks_performed: string[];
    next_evidence: string[];
    next_action: string;
    needs_user_input: boolean;
    training_exercise: string;
    exercise_rubric: string[];
    retest_plan: string[];
  };
};

export type VireaxReasoningRequest = {
  schemaVersion: "c1.vireax.reasoning.request.v1";
  claim: string;
  evidence: string;
};

type JsonRecord = Record<string, unknown>;
const statuses = ["OBSERVED", "DERIVED", "HYPOTHESIS", "SPECULATION", "UNKNOWN", "CONTRADICTED"];
const severities = ["low", "medium", "high", "critical"];
const allowedEvidenceRefs = ["user claim/question", "user-supplied evidence packet"];
const maxListItems = 20;
const maxTextLength = 1_500;
export const VIREAX_REASONING_CLAIM_LIMIT = 4_000;
export const VIREAX_REASONING_EVIDENCE_LIMIT = 8_000;

const stageInstructions: Record<OrchestrationStage, string> = {
  reasoning: `Return only a JSON object with keys user_claim (string), reasoning_map (string[]), assumptions (string[]), unknowns (string[]), possible_interpretations (string[]). Faithfully reflect the user; do not flatter or invent intent.`,
  research: `Return only a JSON object with keys claim_ledger (array of {claim:string,status:string,evidence_refs:string[],reasoning:string}), source_refs (string[]), calculation_results (string[]), contradictions (string[]), verification_status:"V0". Use only the supplied task packet. No browsing or external source retrieval is available: never fabricate sources, citations, calculations, or checks. Evidence references may only be "user claim/question" or "user-supplied evidence packet". Use OBSERVED for text directly stated in the packet; otherwise prefer UNKNOWN, DERIVED, or a hypothesis label.`,
  critic: `Return only a JSON object with keys objections (array of {objection:string,counterexample:string,severity:"low"|"medium"|"high"|"critical",test:string}), strongest_alternative (string), tests (string[]). Critique the user claim independently from the original packet; do not assume disagreement is required.`,
  verification: `Return only a JSON object with keys checks_performed (string[]), unresolved_claims (string[]), limitations (string[]), verification_status:"V0". Review the prior analyses for internal consistency only. No external verification, browsing, or executable calculations are available. Do not promote a claim to VERIFIED or claim an unperformed check.`,
  synthesis: `Return only a JSON object with keys summary (string), recommendation (string), options (string[]), tradeoffs (string[]), sensitivity (string[]), reversal_conditions (string[]), known (string[]), unknown (string[]), assumptions (string[]), strongest_alternative (string), checks_performed (string[]), next_evidence (string[]), next_action (string), needs_user_input (boolean), training_exercise (string), exercise_rubric (string[]), retest_plan (string[]). Preserve unresolved objections and uncertainty. Include a focused practice exercise, but do not claim measured improvement.`,
};

function isRecord(value: unknown): value is JsonRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function readText(record: JsonRecord, key: string, allowEmpty = false): string {
  const value = record[key];
  if (typeof value !== "string" || value.length > maxTextLength || (!allowEmpty && !value.trim())) {
    throw new Error(`VIREAX_OUTPUT_INVALID:${key}`);
  }
  return value.trim();
}

function readTextList(record: JsonRecord, key: string): string[] {
  const value = record[key];
  if (!Array.isArray(value) || value.length > maxListItems ||
      !value.every((item) => typeof item === "string" && item.length <= maxTextLength)) {
    throw new Error(`VIREAX_OUTPUT_INVALID:${key}`);
  }
  return value.map((item) => item.trim()).filter(Boolean);
}

function readEvidenceRefs(record: JsonRecord, key: string): string[] {
  const references = readTextList(record, key);
  if (!references.every((reference) => allowedEvidenceRefs.includes(reference))) {
    throw new Error(`VIREAX_OUTPUT_INVALID:${key}`);
  }
  return references;
}

function readRecords(record: JsonRecord, key: string, limit = maxListItems): JsonRecord[] {
  const value = record[key];
  if (!Array.isArray(value) || value.length > limit || !value.every(isRecord)) {
    throw new Error(`VIREAX_OUTPUT_INVALID:${key}`);
  }
  return value;
}

function parseObject(text: string): JsonRecord {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("VIREAX_OUTPUT_INVALID:json");
  }
  if (!isRecord(parsed)) throw new Error("VIREAX_OUTPUT_INVALID:object");
  return parsed;
}

export function vireaxStageInstruction(stage: OrchestrationStage) {
  return stageInstructions[stage];
}

export function validateVireaxReasoningRequest(value: unknown): VireaxReasoningRequest {
  if (!isRecord(value) || value.schemaVersion !== "c1.vireax.reasoning.request.v1" ||
      Object.keys(value).some((key) => !["schemaVersion", "claim", "evidence"].includes(key))) {
    throw new Error("VIREAX_REQUEST_INVALID:schema");
  }
  const claim = typeof value.claim === "string" ? value.claim.trim() : "";
  const evidence = value.evidence === undefined ? "" : typeof value.evidence === "string" ? value.evidence.trim() : null;
  if (!claim || claim.length > VIREAX_REASONING_CLAIM_LIMIT) {
    throw new Error(`VIREAX_REQUEST_INVALID:claim:${VIREAX_REASONING_CLAIM_LIMIT}`);
  }
  if (evidence === null || evidence.length > VIREAX_REASONING_EVIDENCE_LIMIT) {
    throw new Error(`VIREAX_REQUEST_INVALID:evidence:${VIREAX_REASONING_EVIDENCE_LIMIT}`);
  }
  return { schemaVersion: value.schemaVersion, claim, evidence };
}

export function validateVireaxStageOutput(stage: OrchestrationStage, text: string): string {
  const value = parseObject(text);
  let output: VireaxReasoningOutputs[OrchestrationStage];

  if (stage === "reasoning") {
    output = {
      user_claim: readText(value, "user_claim"),
      reasoning_map: readTextList(value, "reasoning_map"),
      assumptions: readTextList(value, "assumptions"),
      unknowns: readTextList(value, "unknowns"),
      possible_interpretations: readTextList(value, "possible_interpretations"),
    };
  } else if (stage === "research") {
    if (value.verification_status !== "V0") throw new Error("VIREAX_OUTPUT_INVALID:verification_status");
    const claimLedger = readRecords(value, "claim_ledger");
    output = {
      claim_ledger: claimLedger.map((claim) => {
        if (typeof claim.status !== "string" || !statuses.includes(claim.status)) {
          throw new Error("VIREAX_OUTPUT_INVALID:claim_ledger.status");
        }
        return {
          claim: readText(claim, "claim"),
          status: claim.status as VireaxReasoningOutputs["research"]["claim_ledger"][number]["status"],
          evidence_refs: readEvidenceRefs(claim, "evidence_refs"),
          reasoning: readText(claim, "reasoning"),
        };
      }),
      source_refs: readEvidenceRefs(value, "source_refs"),
      calculation_results: readTextList(value, "calculation_results"),
      contradictions: readTextList(value, "contradictions"),
      verification_status: "V0",
    };
  } else if (stage === "critic") {
    output = {
      objections: readRecords(value, "objections").map((objection) => {
        if (typeof objection.severity !== "string" || !severities.includes(objection.severity)) {
          throw new Error("VIREAX_OUTPUT_INVALID:objections.severity");
        }
        return {
          objection: readText(objection, "objection"),
          counterexample: readText(objection, "counterexample", true),
          severity: objection.severity as VireaxReasoningOutputs["critic"]["objections"][number]["severity"],
          test: readText(objection, "test", true),
        };
      }),
      strongest_alternative: readText(value, "strongest_alternative", true),
      tests: readTextList(value, "tests"),
    };
  } else if (stage === "verification") {
    if (value.verification_status !== "V0") throw new Error("VIREAX_OUTPUT_INVALID:verification_status");
    output = {
      checks_performed: readTextList(value, "checks_performed"),
      unresolved_claims: readTextList(value, "unresolved_claims"),
      limitations: readTextList(value, "limitations"),
      verification_status: "V0",
    };
  } else {
    if (typeof value.needs_user_input !== "boolean") throw new Error("VIREAX_OUTPUT_INVALID:needs_user_input");
    output = {
      summary: readText(value, "summary"),
      recommendation: readText(value, "recommendation"),
      options: readTextList(value, "options"),
      tradeoffs: readTextList(value, "tradeoffs"),
      sensitivity: readTextList(value, "sensitivity"),
      reversal_conditions: readTextList(value, "reversal_conditions"),
      known: readTextList(value, "known"),
      unknown: readTextList(value, "unknown"),
      assumptions: readTextList(value, "assumptions"),
      strongest_alternative: readText(value, "strongest_alternative", true),
      checks_performed: readTextList(value, "checks_performed"),
      next_evidence: readTextList(value, "next_evidence"),
      next_action: readText(value, "next_action"),
      needs_user_input: value.needs_user_input,
      training_exercise: readText(value, "training_exercise"),
      exercise_rubric: readTextList(value, "exercise_rubric"),
      retest_plan: readTextList(value, "retest_plan"),
    };
  }

  return JSON.stringify(output);
}

export function parseVireaxReasoningOutputs(
  stageOutputs: Partial<Record<OrchestrationStage, string>>,
): VireaxReasoningOutputs {
  const requiredStages: OrchestrationStage[] = ["reasoning", "research", "critic", "verification", "synthesis"];
  let reasoning: VireaxReasoningOutputs["reasoning"] | undefined;
  let research: VireaxReasoningOutputs["research"] | undefined;
  let critic: VireaxReasoningOutputs["critic"] | undefined;
  let verification: VireaxReasoningOutputs["verification"] | undefined;
  let synthesis: VireaxReasoningOutputs["synthesis"] | undefined;
  for (const stage of requiredStages) {
    const text = stageOutputs[stage];
    if (!text) throw new Error(`VIREAX_OUTPUT_MISSING:${stage}`);
    const validated = JSON.parse(validateVireaxStageOutput(stage, text)) as unknown;
    switch (stage) {
      case "reasoning": reasoning = validated as VireaxReasoningOutputs["reasoning"]; break;
      case "research": research = validated as VireaxReasoningOutputs["research"]; break;
      case "critic": critic = validated as VireaxReasoningOutputs["critic"]; break;
      case "verification": verification = validated as VireaxReasoningOutputs["verification"]; break;
      case "synthesis": synthesis = validated as VireaxReasoningOutputs["synthesis"]; break;
    }
  }
  if (!reasoning || !research || !critic || !verification || !synthesis) {
    throw new Error("VIREAX_OUTPUT_MISSING:stage");
  }
  return { reasoning, research, critic, verification, synthesis };
}
