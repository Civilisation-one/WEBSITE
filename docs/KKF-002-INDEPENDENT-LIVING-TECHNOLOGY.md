# KKF-002 — Independent Living and Technology Measurement

**Status:** Implemented specification and calculation contracts; empirical calibration pending.  
**Version:** 1.0.0  
**Date:** 2026-11-29

## 1. Purpose

KKF-002 establishes independent measurement systems for living human cognition and non-living technological capability. The systems may influence one another, but entity identity, assessment criteria, evidence and scores are never merged.

## 2. Entity classes

- `LIVING_HUMAN`: eligible for Kowalski M.
- `LIVING_NON_HUMAN`: separate biological assessment; not assigned a human M score.
- `NON_LIVING_TECHNOLOGY`: eligible for Kardashev technological assessment.
- `NON_LIVING_INFRASTRUCTURE`: eligible for Kardashev technological assessment.
- `INSTITUTIONAL`: contextual actor; institution quality is not itself human wisdom.

AI is assessed as a non-living technological system for this operational model. Its performance does not establish human wisdom or imply a conclusion about machine consciousness.

## 3. Kowalski M — human measurement

Empirical range: 0–2. Domains:

1. Cognition
2. Reasoning
3. Metacognition
4. Epistemic integrity
5. Scientific literacy
6. Learning and adaptability
7. Decision judgement
8. Ethical reasoning
9. Collective coordination
10. Long-term stewardship

The initial aggregation is an equal-weight arithmetic mean, but only when all ten domains have valid measurements:

`M = (1/10) Σ m_d`, with `0 ≤ m_d ≤ 2`.

Incomplete coverage returns a PARTIAL result with no aggregate M. Equal weights are a provisional baseline and require empirical validation. Human population aggregation requires a separate population method and distribution reporting; it must not imply uniform individual capability.

Bands: 0–0.50 Fragmented; 0.50–1.00 Structured; 1.00–1.50 Integrated; 1.50–2.00 Wisdom. Thresholds are proposed and unvalidated.

## 4. Kardashev K — technological profile

The classical energy index is retained as one component:

`K_E = (log10(P_h) - 6) / 10`

`P_h` is average power actually harnessed and controlled in watts. The formula is not applied to theoretical potential. The raw index is retained; display clipping must never replace the raw measurement.

The broader technological profile contains separate measurements for:
- Energy
- Artificial intelligence
- Computing
- Robotics
- Infrastructure
- Automation
- Resilience

These domains do not share a validated common unit. This release therefore does not calculate a composite technological K. A future composite requires operational rubrics, calibration, versioned weights, validation and sensitivity analysis.

## 5. Asymmetry A

A is not calculated from classical energy K alone. It requires a validated composite technological capability index (K_T) in [0, 6.66] and complete human M in [0, 2]:

`A = K_T/6.66 - M/2`, with `-1 ≤ A ≤ 1`.

Positive A indicates normalized technological capability ahead of human maturity; negative A indicates the reverse. It is a diagnostic, not a physical law or direct risk probability. Until K_T calibration exists, A is UNAVAILABLE.

## 6. Interaction records

Living-to-technology relationships are separate records: CREATES, OPERATES, ASSISTS, DEPENDS_ON, INFLUENCES, GOVERNS, EXPOSES_TO_RISK and FEEDBACK. Each record carries direction, observation time and evidence provenance. Interaction data cannot rewrite either entity's score.

## 7. 3S and missingness

The CivScore ternary base `{-1, 0, +1}` may be used per parameter with parameter-specific semantics. Do not average raw ternary values across unlike concepts. UNKNOWN, UNAVAILABLE, CONFLICT and NOT_APPLICABLE are assessment statuses, not ternary values and not zero.

## 8. Evidence, independence and anti-self-scoring

Each assessment must preserve source references, method, evidence grade, confidence, time interval, assessor and dataset hash. Self-submitted evidence may be admitted as SELF_REPORTED but cannot independently satisfy verification. The assessed subject cannot assign, approve, modify or erase its own score. Appeals create new immutable revisions.

The database migration grants read-only access to client roles. Writes must pass a future server-side admission service with independent assessor and conflict-of-interest checks.

## 9. Speculative extension

M > 2 through 6.66 remains a speculative conceptual extension. It is excluded from empirical scoring and API calculation. Labels such as extraterrestrial, post-biological, higher-dimensional, god-like and creator/ultimate intelligence are not verified scientific categories.

## 10. API

`GET /api/kkf` publishes the version, domain registry, separation invariants and explicit UNAVAILABLE measurement states. It does not fabricate current humanity values.

## 11. Validation gates

- Unit tests for domain boundaries and axis/entity separation.
- Database trigger tests for entity class constraints.
- Independent evidence admission and immutable audit log.
- Population aggregation and sampling validation.
- Component scale calibration and weight sensitivity.
- Independent replication before public comparative rankings.
