# MirrorME Personal Local Data v0.1

**Framework:** Marek Kowalski / Civilisation.One  
**Date:** 26 September 2026  
**Status:** Blank template and proposed specification. No member data is included.

## Purpose

Store the minimum permissioned, time-stamped information needed for MirrorME to maintain useful personal context, make testable predictions, and support member-directed advice. A personal local record represents what the member has stated or what a named source observed. Inferences remain separate, uncertain and correctable. “Local” here describes the intended member-controlled storage boundary; actual deployment and security controls must be verified before claiming that data remains on-device.

## Data classes

| Class | Fields | Example purpose |
| --- | --- | --- |
| Member declaration | Stated goal, preference, constraint, priority, effective period | Select advice consistent with current goals |
| Observation | Event, outcome, measurement, unit, observed time and source | Update state and evaluate forecasts |
| Action | Recommended action, member choice, execution receipt, result | Distinguish recommendation from intervention |
| Inference | Estimated state, confidence, supporting record IDs, method/version | Offer context with explicit uncertainty |
| Correction | Record ID, member correction, reason, time, superseding ID | Prevent stale assumptions from persisting |
| Consent | Purpose, scope, grant/revoke time, retention and permitted processors | Gate collection, retrieval and sharing |
| Forecast | Issued probability/distribution, horizon, outcome, baseline, score | Measure whether personal context helps |

## Required envelope for every item

```json
{
  "schema_version": "0.1",
  "record_id": "",
  "member_id_pseudonymous": "",
  "type": "declaration|observation|action|inference|correction|consent|forecast",
  "value": null,
  "unit": null,
  "observed_at_utc": null,
  "recorded_at_utc": "",
  "valid_from_utc": null,
  "review_after_utc": null,
  "source_kind": "member|sensor|verified_record|model|other",
  "source_ref": null,
  "evidence_refs": [],
  "quality": "verified|reported|uncertain|invalid",
  "confidence": null,
  "consent_scope_id": "",
  "purpose": "",
  "sensitivity": "standard|restricted",
  "visibility": "member_only|approved_service|approved_community_aggregate",
  "model_version": null,
  "supersedes_record_id": null,
  "content_hash": null
}
```

Empty and null values are placeholders, not real records. For a member declaration, preserve the member's actual wording or an approved structured representation. For an inference, include the method/version and evidence IDs; never label an inference as a member statement. `confidence` is a calibrated probability only when that calibration has been demonstrated; otherwise use a descriptive uncertainty field. Use stable UTC timestamps with an explicit local timezone field if the member's local day affects meaning.

## Suggested local storage structure

```text
mirrorme-member/
  profile.json              # Current declared goals and preferences, with version refs
  records.jsonl             # Append-only personal event ledger
  consent.jsonl             # Grants, changes and revocations
  forecasts.jsonl           # Frozen forecasts issued before outcomes
  outcomes.jsonl            # Later outcome observations and adjudication
  corrections.jsonl         # Superseding statements and dispute history
  manifest.json             # Schema, key IDs, retention policy and integrity hashes
```

Keep sensitive raw sensor streams and documents outside the general ledger under separate access controls; store references when sufficient. The logical structure does not require any particular database. An implementation may use SQLite with WAL, transactions and encryption at rest, provided export and deletion semantics are defined.

## Consent and processing rules

1. Default to no collection and no external transmission until the member grants a specific purpose and scope.
2. Gate every read on active consent, purpose, retention, user role and data sensitivity; a past grant is not blanket permission.
3. Store community aggregates separately from individual records. Release an aggregate only under a documented cohort threshold and applicable consent; do not infer an individual's attribute from a group statistic.
4. Revocation blocks future retrieval and processing. Specify what can be deleted, what legal/operational receipts must be retained, and how derived caches and embeddings are removed or invalidated.
5. Give the member a way to inspect, export, correct and delete eligible records. Preserve append-only correction history in the audit layer subject to the retention policy.
6. Do not turn a recommendation into an action without a separate, current authority check and receipt.

## Retrieval and expanded perception

At cutoff (t), eligible context is

[
H_{i,t}={r:operatorname{owner}(r)=i,;operatorname{observed_at}(r)le t,;
operatorname{consent}(r,t)=1,;operatorname{valid}(r,t)=1}.
]

Retrieval must filter by purpose, time, provenance, quality and relevance. Rank a source higher because it is applicable and reliable, not merely because it is recent or repeated. Label output as **observed**, **member stated**, or **inferred**. If sources conflict, show the conflict and lower confidence; avoid inventing a single settled state. The member can correct an inference, which creates a new record superseding the old one.

A prediction using local history can be written (p(Y_{t+h}mid x_t,u_t,H_{i,t})). Its incremental value is the paired difference in a predeclared proper score between forecasts with and without (H_{i,t}) on later, unseen outcomes. More stored data alone does not prove better perception or prediction.

## Minimal blank member profile

```json
{
  "schema_version": "0.1",
  "member_id_pseudonymous": "",
  "timezone": "",
  "declared_goals": [],
  "declared_preferences": [],
  "constraints": [],
  "authorised_advice_domains": [],
  "authorised_data_sources": [],
  "community_aggregation_opt_in": false,
  "action_approval_policy": "explicit_approval_required",
  "last_member_review_at_utc": null
}
```

## Validation gates before production

- A revoked or expired scope cannot be retrieved, routed to an external model, or added to a new embedding.
- Records dated after the prediction cutoff cannot enter its context.
- A correction changes the active view without silently rewriting the original audit record.
- An inferred preference cannot override an explicit current member declaration.
- Missing, sparse and stale data trigger reduced weight or abstention.
- Data export, deletion requests, cache invalidation and restoration are tested end to end.
- Any actual storage, encryption, authentication and sync claims are verified against the running MirrorME system.

**Evidence boundary:** this file defines a data contract and tests. It does not claim that MirrorME already implements these controls or that its predictions outperform other models.
