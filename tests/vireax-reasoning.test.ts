import assert from "node:assert/strict";
import test from "node:test";
import {
  parseVireaxReasoningOutputs,
  validateVireaxReasoningRequest,
  validateVireaxStageOutput,
} from "../lib/vireax-reasoning";

const records = {
  reasoning: {
    user_claim: "The proposal may reduce delays.",
    reasoning_map: ["The proposal changes the process.", "The process change may affect delays."],
    assumptions: ["The proposed process is implemented."],
    unknowns: ["No outcome data was supplied."],
    possible_interpretations: ["The claim may refer to average or peak delay."],
  },
  research: {
    claim_ledger: [{
      claim: "The process was changed.",
      status: "OBSERVED",
      evidence_refs: ["user-supplied evidence packet"],
      reasoning: "This is stated in the supplied material.",
    }],
    source_refs: ["user-supplied evidence packet"],
    calculation_results: [],
    contradictions: [],
    verification_status: "V0",
  },
  critic: {
    objections: [{
      objection: "The claim lacks an outcome measure.",
      counterexample: "Delays could increase after implementation.",
      severity: "medium",
      test: "Compare a predefined delay measure before and after.",
    }],
    strongest_alternative: "Other operational changes may explain the outcome.",
    tests: ["Use a controlled comparison if feasible."],
  },
  verification: {
    checks_performed: ["Compared the reports for internal consistency."],
    unresolved_claims: ["Whether delays fell remains unresolved."],
    limitations: ["No external source or independent test was used."],
    verification_status: "V0",
  },
  synthesis: {
    summary: "The claim is plausible but unverified.",
    recommendation: "Measure the outcome before making a broader claim.",
    options: ["Run a bounded pilot."],
    tradeoffs: ["A pilot costs time but reduces uncertainty."],
    sensitivity: ["The result depends on consistent measurement."],
    reversal_conditions: ["Reverse the recommendation if the pilot increases delays."],
    known: ["A process change is proposed."],
    unknown: ["Its effect on delays."],
    assumptions: ["The metric can be measured consistently."],
    strongest_alternative: "Other operational changes explain the result.",
    checks_performed: ["Reviewed consistency only."],
    next_evidence: ["A baseline and follow-up delay measure."],
    next_action: "Define the delay metric and record a baseline.",
    needs_user_input: false,
    training_exercise: "List one observation, one inference and one assumption in the claim.",
    exercise_rubric: ["Correctly distinguishes the three categories."],
    retest_plan: ["Classify the same categories in a new example."],
  },
};

test("validates all structured VIREAX stage contracts", () => {
  const validated = parseVireaxReasoningOutputs(
    Object.fromEntries(Object.entries(records).map(([stage, value]) => [stage, JSON.stringify(value)])),
  );
  assert.equal(validated.reasoning.user_claim, records.reasoning.user_claim);
  assert.equal(validated.research.verification_status, "V0");
  assert.equal(validated.synthesis.needs_user_input, false);
});

test("rejects malformed JSON and missing required fields", () => {
  assert.throws(() => validateVireaxStageOutput("reasoning", "not json"), /VIREAX_OUTPUT_INVALID:json/);
  assert.throws(
    () => validateVireaxStageOutput("reasoning", JSON.stringify({ user_claim: "Missing arrays." })),
    /VIREAX_OUTPUT_INVALID:reasoning_map/,
  );
});

test("rejects unsupported confidence labels and upgrades beyond model-only V0", () => {
  const unsupportedLabel = {
    ...records.research,
    claim_ledger: [{ ...records.research.claim_ledger[0], status: "VERIFIED" }],
  };
  assert.throws(
    () => validateVireaxStageOutput("research", JSON.stringify(unsupportedLabel)),
    /VIREAX_OUTPUT_INVALID:claim_ledger\.status/,
  );
  assert.throws(
    () => validateVireaxStageOutput("verification", JSON.stringify({ ...records.verification, verification_status: "V3" })),
    /VIREAX_OUTPUT_INVALID:verification_status/,
  );
});

test("validates the versioned reasoning request and rejects unexpected fields", () => {
  const request = {
    schemaVersion: "c1.vireax.reasoning.request.v1",
    claim: "Review this claim.",
    evidence: "The supplied evidence.",
  };
  assert.deepEqual(validateVireaxReasoningRequest(request), request);
  assert.throws(
    () => validateVireaxReasoningRequest({ ...request, hiddenContext: "unexpected" }),
    /VIREAX_REQUEST_INVALID:schema/,
  );
  assert.throws(
    () => validateVireaxReasoningRequest({ ...request, claim: " " }),
    /VIREAX_REQUEST_INVALID:claim/,
  );
});

test("rejects model-invented source references", () => {
  const fabricatedReference = {
    ...records.research,
    source_refs: ["https://example.invalid/source"],
  };
  assert.throws(
    () => validateVireaxStageOutput("research", JSON.stringify(fabricatedReference)),
    /VIREAX_OUTPUT_INVALID:source_refs/,
  );
});
