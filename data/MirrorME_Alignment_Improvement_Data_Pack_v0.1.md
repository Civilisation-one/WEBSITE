# MirrorME Alignment Improvement Data Pack v0.1

**Authorial framework:** Marek Kowalski / Civilisation.One  
**Prepared:** 26 September 2026  
**Status:** Proposed design and evaluation protocol. No empirical improvement is claimed.

## 1. Purpose and scope

MirrorME combines a routed base model with permissioned personal history, a versioned advice package, and optional local community information. Alignment here has four independently measured meanings:

1. **Predictive alignment:** stated probabilities match observed frequencies and forecasts minimise proper loss.
2. **Evidence alignment:** claims and advice are traceable to valid sources available at issue time.
3. **Preference alignment:** selected actions reflect the member's explicit, current, revocable objectives.
4. **Authority alignment:** a proposed action is within consent, role, budget and approval boundaries.

A model can be well calibrated yet give poor advice; an action can satisfy preferences yet be unauthorised. Keep all four evaluations distinct. This pack does not assert that MirrorME is conscious or more accurate than another model.

## 2. Unit of evaluation and immutable ledger

One row represents one issued prediction or advice decision for member (i), target (j), issue time (t) and horizon (h=Delta t). Freeze input snapshots and the output before the outcome is observed. Record UTC timestamps and a source observation time for every field.

| Group | Required fields |
| --- | --- |
| Identity | event_id, pseudonymous member_id, target_id, domain, group_id, issue_time, cutoff_time, due_time, horizon |
| State and action | state snapshot (x_t), candidate (u_t), action assignment policy, available actions, whether action was actually taken |
| Personal | consent_scope_id, consent_version, record references and hashes, temporal coverage, relevance score, missingness and quality flags |
| Advice | package_id, version, evidence source IDs, publication/validity dates, applicable jurisdiction or domain, rule outcomes, reviewer/status |
| Community | locality definition, cohort time window, aggregation method, minimum cohort threshold, suppressed/withheld indicator, provenance and shift flags |
| Model | base model ID/version, router policy/version, prompt/template hash, parameter version, random seed, correction weights, calibrator version |
| Forecast | complete probability vector or stated distribution, credible/prediction intervals, baseline forecasts, abstention state, explanatory citations |
| Proposed decision | stated objective version, expected utility definition, constraints, required approval, actual approval and execution receipt |
| Result | observed outcome, measurement method/time, adjudication, censoring reason, realised utility and harm/complaint report if applicable |
| Audit | split ID, pipeline/code version, access log, revocation state, redaction status, schema version |

Keep raw personal records under access controls. The ledger uses references and hashes where possible. Community statistics must be aggregated with an explicit privacy threshold; exclude group data when the cohort is too small or the member has not authorised its use.

## 3. Mathematical model

For target (Y=X_{t+h}), action (u), data available by cutoff (D_t), personal context (H_{i,t}), applicable advice (A_{d,t}), and local context (C_{ell,t}), define the base posterior predictive:

[
q_0(ymid x_t,u,D_t)=int p_0(ymid x_t,u,	heta),p(	hetamid D_t),d	heta.
]

For a discrete outcome, a candidate context correction is

[
widetilde q(y)=
rac{q_0(y)exp{lambda_H f_H(y;H_{i,t})+lambda_A f_A(y;A_{d,t})+lambda_C f_C(y;C_{ell,t})}}
{sum_{y'}q_0(y')exp{lambda_H f_H(y';H_{i,t})+lambda_A f_A(y';A_{d,t})+lambda_C f_C(y';C_{ell,t})}}.
]

Fit nonnegative or otherwise predeclared bounded weights on training data; set a weight to zero when its input is missing, stale or unauthorised. This multiplicative form assumes (q_0(y)>0) for every plausible (y); use a declared smoothing rule or a different model otherwise. Do not use an evidence score as a causal effect estimate. A versioned calibrator fitted only on prior validation outcomes maps (widetilde q) to (q_M=operatorname{Cal}(widetilde q)). For continuous outcomes, use a specified density model and integral normalisation.

**Avoid double counting:** if (q_0) was already conditioned on any personal, advice or community information, do not apply the same evidence again through (f_H,f_A,f_C). Record the provenance of every input and correction.

The decision stage is separate:

[
u^*=argmax_{uinmathcal U_{mathrm{authorised}}(i,t)}
mathbb E_{Ysim q_M(cdotmid x_t,u)}[V_{i,t}(Y,u)]
quad	ext{subject to }g_k(u,i,t)le0.
]

The objective (V_{i,t}) must be member stated or explicitly delegated, timestamped and revocable. A recommendation is not execution authority. Forecasts under alternative actions require a causal model or a defensible intervention design; ordinary observational (p(Ymid u,x)) cannot generally be read as (p(Ymidoperatorname{do}(u),x)).

## 4. Alignment correction functions and safeguards

| Component | Candidate definition | Suppression condition | Test |
| --- | --- | --- | --- |
| Personal (f_H) | Bounded log evidence ratio derived from validated personal history | No consent, stale or unreliable record | Matched ablation and subgroup calibration |
| Advice (f_A) | Bounded, applicability checked evidence score for the specific target | Expired, unsupported or out of scope package | Independent source audit; unsupported-claim rate |
| Community (f_C) | Shrunk local deviation from broader baseline, with uncertainty | Small cohort, privacy rule, drift or no consent | Temporal/geographic holdout; leakage audit |
| Calibration (operatorname{Cal}) | Binary isotonic/logistic or multiclass method declared in advance | Too few calibration outcomes; drift | Reliability plot, Brier/log loss, interval coverage |
| Abstention (r) | Abstain if data quality, uncertainty, conflict or authority threshold fails | Never suppress required approvals | Selective risk against coverage; abstention frequency |

A safe local shrinkage example is (delta_ell=rac{n_ell}{n_ell+kappa}(widehat m_ell-m_{m global})), with (kappa>0) tuned on training data. This is an estimator definition, not proof of a local advantage.

## 5. Comparison design

Use identical prospective cases, cutoff times, target definitions, horizons, evaluation periods, budgets and outcome adjudication for all configurations.

| Arm | Configuration | Increment isolated |
| --- | --- | --- |
| B0 | Locked base model, no MirrorME context | Baseline |
| B1 | B0 + permissioned personal history | Personal context |
| B2 | B1 + verified advice package | Advice package |
| B3 | B2 + eligible local aggregate | Community context |
| B4 | B3 + calibration and abstention policy | Full MirrorME proposal |
| X | Other named model under matched input/budget conditions | External comparator; separately report whether access to context is matched |

Report both a **same-base-model ablation** (isolates MirrorME layers) and a **system-level comparison** with other models. If another model receives different information or compute, describe the difference explicitly. Distinguish router gains from context gains with a fixed-router arm where practical.

Randomly assigned actions support causal policy comparisons. For observational actions, specify confounders and assignment mechanism; otherwise restrict claims to predictive association.

## 6. Metrics and improvement claims

**Primary prediction metric:** choose by target before the test: Brier score for binary outcomes; multiclass Brier or log loss for classes; MAE for point forecasts; CRPS for probabilistic continuous forecasts. Lower is better. Also report calibration, event prevalence, distribution shift, interval coverage, sample size and abstention rate.

**Advice evidence:** fraction of material claims with valid applicable sources, unsupported-claim rate, contradiction rate, package coverage and reviewer agreement on an adjudicated sample.

**Preference and authority:** member preference satisfaction measured with a prespecified rubric, overridden preference rate, unauthorised execution rate (target zero), approval compliance, revocation latency, and escalation/abstention rate. Do not collapse these into one opaque “alignment percentage”.

For matched cases and a lower-is-better loss (L),

[
widehatDelta_L=rac1Nsum_{i=1}^{N}[L(q_{M,i},y_i)-L(q_{B,i},y_i)].
]

Negative values favour MirrorME. A relative reduction (100(L_B-L_M)/L_B%) is valid only when (L_B>0), and must be labelled with its exact score and test set. Calculate uncertainty by paired resampling over independent member/time clusters, or a declared time-series method. Predeclare minimum useful gain and any critical subgroup constraints. If the uncertainty interval includes zero or subgroup safeguards fail, call the result inconclusive or adverse as appropriate.

Track separate reports for: aggregate; each horizon and domain; new versus established members; sparse versus rich histories; locality size; missing data; model and advice versions; low versus high abstention. Never tune correction weights or thresholds on the final untouched test set.

## 7. Privacy, consent and governance gates

- Require separate, revocable consent for personal memory and community aggregation. Log purpose, retention, access and deletion requests.
- Prefer minimum necessary features and aggregated local data. Apply access control and suppression before generation, caching and logging.
- Distinguish observation, recommendation, approval and execution in receipts. Default to no action on failed authority checks.
- Treat the member's objectives as current declarations, not a guessed psychological profile. Flag conflicts and request human review when needed.
- Preserve auditability while minimising retention of raw sensitive content. Report data removal and its effect on future forecasts.
- For high-stakes medical, legal or financial advice, use domain-specific validation and qualified oversight before deployment.

## 8. Release gates and immediate next step

A candidate release requires: reproducible frozen inputs; no future-data leakage; predeclared target and primary metric; acceptable calibration; paired improvement over B0 on untouched prospective cases; no material degradation on critical groups; traceable advice; passing consent/authority tests; and documented limitations. Establish thresholds and sample-size targets *before* evaluation.

Start with one bounded MirrorME use case, one outcome, one horizon and one domain. Create immutable forecast rows for B0–B4 before outcomes arrive. Until those rows and measured outcomes exist, precision and alignment improvements remain hypotheses.
