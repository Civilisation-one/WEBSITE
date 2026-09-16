# MIRROR — Multi-Domain Reference Engine / Thin Line Evidence Gate

**Source:** MIRROR-SPEC-001 v1.1 (16 September 2026). **Implementation:** reference prototype v0.1. MIRROR scientific research is not the MirrorME personal-assistant identity module.

The repository's `python-app/mirror_ref.py` is a small finite-system numerical reference library with three *separate* diagnostic domains. Do not compare raw cross-domain metrics as though they measured one physical property.

| Domain | Contract | Outputs | Interpretation boundary |
|---|---|---|---|
| Quantum | Finite-dimensional Hermitian Hamiltonian; initial density; explicitly supplied physical reference density, Hermitian observables, strictly positive reference scales, hbar and averaging window | Exact-ED finite-T sinc average including midpoint phase; numerical energy-block dephasing; residuals and equally weighted MIRROR index; energy-basis IPR | Positive memory is reference/observable-relative; no automatic scar classification or Thin Line proof. Numerical near-degeneracy tolerance is not a physical theorem. |
| Lattice | UM-EXP-001 saturating map; periodic sites, lambda, kappa, partition threshold, fixed seed; annealed / quenched / no noise distinguished | Connected partitions, true equivalence-class refinement, strict-refinement steps, edge births/deaths, total variation | `lambda=2` is an amplitude threshold, not a sharpening transition. `lambda*kappa=1` is the nonzero-uniform linear-instability boundary on even rings (lambda>1, kappa>0). No sharpening critical curve is established. |
| Graph | Finite symmetric nonnegative undirected adjacency, positive diffusion times | Combinatorial Laplacian spectrum, heat return and spectral gap | No automatic 3D emergence, physical metric, length calibration, spacetime or cosmological P(k). |

## Local run

```bash
cd python-app
python -m pip install -r requirements-dev.txt
python -m pytest -q test_mirror_ref.py
```

The existing Python CI runs `pytest` for changes under `python-app/**`. No public compute endpoint has been added. The `/mirror` web page is an informative dashboard entry, not a claim that a live worker/queue or API exists.

## Thin Line Engine upgrade: evidence boundary

`evidence_gate(domain, numerical_checks, registered=False, matched_controls=False, independent_replication=False)` produces a versioned gate object and always returns `thin_line_physics_confirmed=false` in this reference implementation. A numerical pass can only produce `computed_not_validated`; an invariant failure produces `inconclusive`. No call to this function confers authority or validates physics.

**Required for later physical claims:** immutable preregistration and reference-ensemble declaration; matched chaotic and ordinary-scar controls; independent experiment units; uncertainty and finite-size convergence; held-out reproduction; and a Thin-Line-specific prediction beyond known scar mechanisms. These are NOT implemented as a confirmation pipeline by this prototype. Receipt hashes produced by `digest_result` are labelled **unsigned**, attest only bytes, and do not certify truth.

## Scope and limitations

- Quantum input supports NumPy complex matrices through Python; the browser does not currently provide a complex-matrix JSON transport, full study registry, solver queue or runtime endpoints.
- Quantum index currently uses the deliberately fixed equal-weight convention across observables; full preregistered weight and covariance schemas, rank/null-space residuals and reference estimation uncertainty are pending.
- Numerical energy blocks use an explicit tolerance and disjoint blocks. Sensitivity to the tolerance, complete degeneracy tests and finite-size convergence remain separate validation gates.
- Lattice births/deaths are raw threshold-crossing counts. No noise-subtracted coherent birth rate or long-time scar lifetime has been established.
- The finite graph heat return alone does not estimate a robust spectral dimension or satisfy the metric-emergence gate.
- The reference engine is deliberately fail-closed on scientific interpretation: small-system numerical results are *not* observations of nature.

## Six-phase rollout (MIRROR-SPEC-001)

| Phase | Current disposition | Exit condition |
|---|---|---|
| A. Mathematics and schemas | Partial: kernel, domain outputs, gate schema | Immutable manifests, registered scales and reference contracts |
| B. Local exact-ED reference | Candidate: numerical fixtures and Python tests | Complete MAT-01–06, NUM-01–02, IDX-01, convergence and logs on a pinned environment |
| C. API and provenance | Not built | Authorised FastAPI, immutable registry, quotas, job lifecycle, deterministic replay |
| D. Dashboard | Static research page only | Authenticated API-linked results, uncertainty, controls and gate status |
| E. Scar controls | Not built | Recognised scar Hamiltonian with matched controls and independent replication |
| F. Thin Line comparison | Blocked | Distinctive TL intervention and excess beyond ordinary-scar controls |

To add a live compute API, require explicit scoped identity, bounded resource budgets, server-validated manifests, fixed controls, append-only receipts and no arbitrary uploaded-code execution. Never expose this library as an unauthenticated POST-to-compute endpoint.
