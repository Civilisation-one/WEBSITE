# MirrorME Individual Differences Recognition v0.1

**Authorial framework:** Marek Kowalski / Civilisation.One  
**Date:** 26 September 2026  
**Status:** Proposed specification; no psychometric or outcome validation claimed.

## 1. Definition

Individual differences recognition (IDR) identifies specific, context-dependent differences in what a member has stated, demonstrated, or found useful. Its purpose is to adapt assistance under member control, not to assign a permanent type, diagnose a condition, or infer intelligence from conversation.

A recognised claim is

[
r_{i,k,t}=(a_k,c_k,e_k,	au_k,q_k,s_k,v_k),
]

where (a_k) is the narrowly defined attribute, (c_k) the context and task, (e_k) evidence references, (	au_k) observation and review times, (q_k) uncertainty, (s_k) consent scope, and (v_k) record version. A claim is active only while the evidence is relevant, current, and permitted for this purpose.

## 2. Evidence hierarchy and boundaries

| Category | Appropriate evidence | Allowed output | Avoid |
| --- | --- | --- | --- |
| Stated goal/value | Current member declaration | “You said your priority is X” | Overriding the current declaration with an inferred goal |
| Interest/preference | Member report or repeated task choices | “You preferred derivations in these tasks” | Permanent cognitive-style labels from few examples |
| Task-specific ability | Defined task, scoring rule, repeated performance | “You completed these tasks at this level” | General IQ or ability ranking from chat |
| Current state | Member report or bounded sensor reading | “You reported feeling tired” | Claiming to know private feelings from tone |
| Working support | Controlled or alternating formats with feedback | “This format helped on this task set” | Assuming preference proves better performance |
| Formal trait/test | Valid, suitably administered instrument and qualified interpretation where required | Only the validated interpretation for an approved purpose | Fabricated scores, diagnosis or employment decisions from an AI impression |

Keep member declarations, observations, inferences and formal assessment results in distinct data types. Record negative evidence and member disagreement. A repeated pattern is evidence about a context, not proof of an essence.

## 3. Record contract

```json
{
  "schema_version": "0.1",
  "recognition_id": "",
  "member_id_pseudonymous": "",
  "attribute_name": "",
  "claim": "",
  "context": {
    "domain": "",
    "task_type": "",
    "environment": "",
    "time_window_utc": ["", ""]
  },
  "claim_type": "member_stated|observed|inferred|formal_assessment",
  "evidence_record_ids": [],
  "counterevidence_record_ids": [],
  "observation_count": 0,
  "uncertainty": {
    "method": "",
    "estimate": null,
    "interval": null,
    "calibration_status": "not_validated"
  },
  "source_and_instrument": "",
  "recognition_model_version": "",
  "consent_scope_id": "",
  "permitted_uses": [],
  "created_at_utc": "",
  "review_after_utc": "",
  "status": "proposed|member_confirmed|contested|superseded|expired",
  "supersedes_recognition_id": null,
  "member_correction_record_id": null
}
```

No empty example should be interpreted as actual member data. Confidence values must not be called calibrated probabilities unless their calibration has been evaluated.

## 4. Recognition workflow

1. **Define an actionable question.** Example: “Does a short diagram improve comprehension for this member on routing tasks?”
2. **Get purpose-specific consent.** Permit a member to decline profiling without losing access to basic assistance.
3. **Collect narrow evidence.** Time-stamp statements and outcomes; exclude future records from earlier decisions.
4. **Generate a tentative, bounded claim.** Include context, uncertainty, source, counterevidence and review date.
5. **Show it to the member.** Allow confirm, edit, reject and delete, with corrections applied to the active profile.
6. **Adapt one support variable.** For example explanation length, modality, pacing or task difficulty. Never silently alter member goals or execution permissions.
7. **Measure later outcomes.** Compare the same system with and without the adaptation on suitable tasks.
8. **Decay or retire stale claims.** New explicit declarations supersede older inferred preferences.

## 5. Formal adaptation model

Let (h_{i,t}) denote eligible personal history, (r_{i,t}) active recognitions, (x_t) task context, and (a) an assistance style or action. Select an authorised adaptation using

[
a_{i,t}^{*}=argmax_{ainmathcal A_{mathrm{allowed}}}
mathbb E[U_{i,t}(Y,a)mid x_t,h_{i,t},r_{i,t}]
]

subject to current member goals, consent, capability and safety constraints. The expectation is a proposed decision model, not a measured causal effect. If historical choices of (a) were nonrandom, observational outcomes may be confounded.

For a recognition claim (r), define its **incremental value** on a predeclared outcome and test period as

[
Delta_r=mathbb E[L(Y,widehat Y_{mathrm{without} r})-
L(Y,widehat Y_{mathrm{with} r})].
]

Positive (Delta_r) indicates lower prediction loss when using the recognition. Advice utility needs a separate outcome measure; predictive gain does not establish improved wellbeing. Estimate uncertainty on matched prospective cases, grouping repeated observations by member. Predefine the smallest useful effect before testing.

## 6. Evaluation

**Recognition quality:** agreement with member statements and independently adjudicated observations; reliability across repeated comparable contexts; calibration of any probabilities; time-to-correction; false assertion rate.

**Adaptation benefit:** within-member randomised or counterbalanced comparison where appropriate, with prespecified task success, comprehension, member-rated usefulness, completion time and unwanted-adaptation rate. Report attrition, missing outcomes and carryover effects. Prefer direct task outcomes to engagement alone.

**Fairness:** compare error, access, abstention and harm across relevant groups only where lawful, consented and adequately sampled. Test whether language, disability, age, culture or sparse histories distort recognition. Do not make a consequential decision from a weak inferred trait.

**Governance:** audit consent use, disclosure, member corrections, revocation and data deletion. Report unauthorised use as a separate failure, even if average performance rises.

## 7. Example (synthetic)

> Member states a preference for equations on a physics task. In four later comparable tasks, two equation-first and two summary-first explanations are provided under a declared alternation rule. The member's task comprehension and rating are recorded. MirrorME may report which format performed better **for those tasks**, with uncertainty. It should not infer a general learning style or intelligence score.

## 8. Release criteria and evidence boundary

Before deployment, verify purpose-specific consent, claim provenance, member inspection and correction, stale-record retirement, and separation of recommendation from execution. Before claiming benefit, demonstrate improvement against a no-IDR MirrorME baseline on prospective outcomes with uncertainty estimates and no material increase in false labels or unwanted adaptations.

Guiding assessment references: [AERA/APA/NCME Standards for Educational and Psychological Testing](https://ncme.org/resources/books/testing-standards/) and [International Test Commission Guidelines on Test Use](https://www.intestcom.org/page/15). The standards concern valid interpretation, reliability and appropriate use; this document does not claim the proposed IDR system itself meets them.
