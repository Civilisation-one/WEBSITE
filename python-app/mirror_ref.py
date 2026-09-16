"""MIRROR v0.1: multi-domain reference diagnostics, not a scar or Thin Line detector.

Quantum quantities use a declared hbar (default 1 for dimensionless natural units).
No positive scientific interpretation follows from a successful calculation.
"""
from __future__ import annotations

import hashlib
import json
from typing import Any

import numpy as np

VERSION = "mirror.reference/0.1"
MAX_DIM = 64


class InputError(ValueError):
    """Reject malformed scientific input without silently repairing it."""


def _array(value: Any, name: str) -> np.ndarray:
    array = np.asarray(value, dtype=np.complex128)
    if array.ndim != 2 or array.shape[0] != array.shape[1]:
        raise InputError(f"{name} must be a square matrix")
    if not np.all(np.isfinite(array)):
        raise InputError(f"{name} contains non-finite entries")
    if array.shape[0] > MAX_DIM:
        raise InputError(f"{name} dimension exceeds {MAX_DIM}")
    return array


def _hermitian(value: Any, name: str) -> np.ndarray:
    matrix = _array(value, name)
    if not np.allclose(matrix, matrix.conj().T, rtol=0, atol=1e-10):
        raise InputError(f"{name} is not Hermitian")
    return matrix


def _density(value: Any, name: str, dim: int) -> np.ndarray:
    rho = _hermitian(value, name)
    if rho.shape != (dim, dim):
        raise InputError(f"{name} dimension mismatch")
    if abs(np.trace(rho) - 1) > 1e-9:
        raise InputError(f"{name} must have trace 1")
    if np.min(np.linalg.eigvalsh(rho)) < -1e-9:
        raise InputError(f"{name} must be positive semidefinite")
    return rho


def sinc_kernel(omega: np.ndarray | float, duration: float, start: float = 0.0) -> np.ndarray:
    """Exact rectangular averaging kernel, including complex midpoint phase."""
    if not (np.isfinite(duration) and duration > 0 and np.isfinite(start)):
        raise InputError("duration must be positive; start must be finite")
    omega = np.asarray(omega, dtype=float)
    return np.exp(1j * omega * (start + duration / 2)) * np.sinc(omega * duration / (2 * np.pi))


def evidence_gate(domain: str, numerical_checks: dict[str, bool], *,
                  registered: bool = False, matched_controls: bool = False,
                  independent_replication: bool = False) -> dict[str, Any]:
    """Thin Line Engine v0.1 gate: computation is not scientific confirmation."""
    checks = {str(k): bool(v) for k, v in numerical_checks.items()}
    passed = bool(checks) and all(checks.values())
    return {
        "schema_version": "thin-line.evidence/0.1",
        "domain": domain,
        "checks": checks,
        "gates": {
            "numerical": passed,
            "preregistered": bool(registered),
            "matched_controls": bool(matched_controls),
            "independent_replication": bool(independent_replication),
        },
        "computation_status": "computed" if passed else "rejected",
        "scientific_status": "computed_not_validated" if passed else "inconclusive",
        "thin_line_physics_confirmed": False,
        "allowed_claim": "mathematical/numerical diagnostic only" if passed else "no supported result",
    }


def quantum_reference(hamiltonian: Any, initial_density: Any, observables: dict[str, Any],
                      reference_density: Any, reference_scales: dict[str, float],
                      duration: float, *, start: float = 0.0, hbar: float = 1.0,
                      degeneracy_tol: float = 1e-10) -> dict[str, Any]:
    """Exact ED: finite-T filter, degenerate-block limit and reference residuals."""
    h = _hermitian(hamiltonian, "Hamiltonian")
    dim = len(h)
    if not (0 < dim <= MAX_DIM):
        raise InputError("invalid Hilbert dimension")
    if not (np.isfinite(hbar) and hbar > 0):
        raise InputError("hbar must be positive")
    if not (np.isfinite(degeneracy_tol) and degeneracy_tol >= 0):
        raise InputError("degeneracy_tol must be finite and nonnegative")
    if not observables or set(observables) != set(reference_scales):
        raise InputError("nonempty observables and exactly matching reference scales required")
    rho = _density(initial_density, "initial_density", dim)
    ref = _density(reference_density, "reference_density", dim)
    energies, vectors = np.linalg.eigh(h)
    rho_e = vectors.conj().T @ rho @ vectors
    differences = energies[:, None] - energies[None, :]
    kernel = sinc_kernel(differences / hbar, duration, start)
    # rho[m,n](t) = rho[m,n](0) exp[-i (E_m-E_n)t/hbar].
    averaged_e = rho_e * np.conj(kernel)
    # Disjoint numerical blocks avoid a non-transitive pairwise-tolerance mask.
    labels = np.zeros(dim, dtype=int)
    block = 0
    anchor = energies[0]
    for i in range(1, dim):
        if abs(energies[i] - anchor) > degeneracy_tol:
            block += 1
            anchor = energies[i]
        labels[i] = block
    infinite_e = rho_e * (labels[:, None] == labels[None, :])
    averaged = vectors @ averaged_e @ vectors.conj().T
    infinite = vectors @ infinite_e @ vectors.conj().T
    scores: dict[str, dict[str, float]] = {}
    for key, raw in observables.items():
        op = _hermitian(raw, f"observable {key}")
        if op.shape != h.shape:
            raise InputError(f"observable {key} dimension mismatch")
        scale = float(reference_scales[key])
        if not (np.isfinite(scale) and scale > 0):
            raise InputError(f"reference scale {key} must be fixed and positive")
        ref_value = float(np.trace(ref @ op).real)
        value_t = np.trace(averaged @ op)
        value_inf = np.trace(infinite @ op)
        if abs(value_t.imag) > 1e-8 or abs(value_inf.imag) > 1e-8:
            raise InputError("observable expectation has unexpected imaginary residue")
        scores[key] = {
            "reference": ref_value,
            "finite_average": float(value_t.real),
            "infinite_average": float(value_inf.real),
            "residual_T": float(value_t.real - ref_value),
            "residual_infinity": float(value_inf.real - ref_value),
            "reference_scale": scale,
        }
    weights = np.ones(len(scores)) / len(scores)
    memory_T = float(np.sqrt(sum(w * (s["residual_T"] / s["reference_scale"]) ** 2
                                 for w, s in zip(weights, scores.values()))))
    memory_inf = float(np.sqrt(sum(w * (s["residual_infinity"] / s["reference_scale"]) ** 2
                                   for w, s in zip(weights, scores.values()))))
    energy_weights = np.real(np.diag(rho_e))
    purity = float(np.sum(energy_weights**2))
    checks = {
        "hamiltonian_hermitian": True,
        "density_physical": True,
        "reference_physical": True,
        "time_average_trace": abs(np.trace(averaged) - 1) < 1e-9,
        "infinite_average_trace": abs(np.trace(infinite) - 1) < 1e-9,
    }
    return {
        "schema_version": VERSION, "domain": "quantum", "dimension": dim,
        "duration": float(duration), "start": float(start), "hbar": float(hbar),
        "energies": energies.tolist(), "observables": scores,
        "memory_T": memory_T, "memory_infinity": memory_inf,
        "energy_basis_ipr": purity, "effective_energy_states": 1 / purity,
        "degeneracy_tolerance": degeneracy_tol,
        "degeneracy_warning": "numerical tolerance is not proof of exact energy degeneracy",
        "evidence": evidence_gate("quantum", checks),
    }


def _partition_labels(values: np.ndarray, threshold: float) -> tuple[int, ...]:
    """Connected ring components for edges |a[i+1]-a[i]| <= threshold."""
    n = len(values)
    parent = list(range(n))

    def root(index: int) -> int:
        while parent[index] != index:
            index = parent[index]
        return index

    for i in range(n):
        j = (i + 1) % n
        if abs(values[j] - values[i]) <= threshold:
            parent[root(i)] = root(j)
    return tuple(root(i) for i in range(n))


def refines(new: tuple[int, ...], old: tuple[int, ...]) -> bool:
    """Actual equivalence-class containment; counts alone cannot establish refinement."""
    if len(new) != len(old):
        raise InputError("cannot compare partitions of different carriers")
    return all(new[i] != new[j] or old[i] == old[j]
               for i in range(len(new)) for j in range(len(new)))


def lattice_reference(initial: list[float], lam: float, kappa: float, threshold: float,
                      steps: int, *, noise_kind: str = "none", noise_sigma: float = 0.0,
                      seed: int = 0) -> dict[str, Any]:
    """UM-EXP-001: separate quenched and annealed noise, count true refinements."""
    values = np.asarray(initial, dtype=float)
    if values.ndim != 1 or not (4 <= len(values) <= 1024) or not np.all(np.isfinite(values)):
        raise InputError("initial lattice must have 4..1024 finite sites")
    if not (0 <= steps <= 10000 and np.isfinite(lam) and np.isfinite(kappa)):
        raise InputError("invalid steps, lambda or coupling")
    if not (np.isfinite(threshold) and threshold >= 0 and np.isfinite(noise_sigma) and noise_sigma >= 0):
        raise InputError("invalid threshold or sigma")
    if noise_kind not in {"none", "annealed", "quenched"}:
        raise InputError("noise_kind must be none, annealed or quenched")
    if noise_kind == "none" and noise_sigma != 0:
        raise InputError("nonzero noise_sigma requires specified noise kind")
    rng = np.random.default_rng(seed)
    fixed_noise = rng.normal(0, noise_sigma, len(values)) if noise_kind == "quenched" else np.zeros(len(values))
    previous_partition = _partition_labels(values, threshold)
    previous_edges = abs(np.roll(values, -1) - values) > threshold
    strict_refinements = refinements = births = deaths = 0
    for _ in range(steps):
        noise = rng.normal(0, noise_sigma, len(values)) if noise_kind == "annealed" else fixed_noise
        values = lam * values / (1 + values**2) + kappa * (
            (np.roll(values, 1) + np.roll(values, -1)) / 2 - values) + noise
        if not np.all(np.isfinite(values)):
            raise InputError("lattice trajectory diverged")
        partition = _partition_labels(values, threshold)
        new_edges = abs(np.roll(values, -1) - values) > threshold
        births += int(np.sum(new_edges & ~previous_edges))
        deaths += int(np.sum(previous_edges & ~new_edges))
        forward = refines(partition, previous_partition)
        refinements += int(forward)
        strict_refinements += int(forward and not refines(previous_partition, partition))
        previous_partition, previous_edges = partition, new_edges
    return {
        "schema_version": VERSION, "domain": "lattice", "noise_kind": noise_kind,
        "seed": seed, "steps": steps, "block_count": len(set(previous_partition)),
        "total_variation": float(np.sum(abs(np.roll(values, -1) - values))),
        "refinement_fraction": refinements / steps if steps else None,
        "strict_refinement_steps": strict_refinements,
        "interface_births": births, "interface_deaths": deaths,
        "net_interface_creation": births - deaths,
        "linear_stability_boundary_lambda_kappa": lam * kappa,
        "stability_note": "lambda*kappa=1 applies to nonzero uniform branches on even periodic lattices for lambda>1, kappa>0",
        "evidence": evidence_gate("lattice", {"trajectory_finite": True, "partition_containment_used": True}),
    }


def graph_reference(adjacency: Any, times: list[float]) -> dict[str, Any]:
    """Graph-native heat and Laplacian diagnostic; no spacetime inference."""
    a = _array(adjacency, "adjacency")
    if not np.allclose(a, a.T.conj(), rtol=0, atol=1e-10) or np.max(abs(a.imag)) > 1e-10:
        raise InputError("graph adjacency must be real symmetric")
    a = a.real
    if np.any(a < 0) or not np.allclose(np.diag(a), 0, atol=1e-12):
        raise InputError("graph weights must be nonnegative; diagonal must vanish")
    if not times or len(times) > 128 or any(not np.isfinite(t) or t <= 0 for t in times):
        raise InputError("times must be 1..128 positive finite diffusion scales")
    laplacian = np.diag(a.sum(axis=1)) - a
    evals = np.linalg.eigvalsh(laplacian)
    if evals[0] < -1e-9:
        raise InputError("Laplacian must be positive semidefinite")
    heat = [float(np.mean(np.exp(-np.maximum(0.0, evals) * t))) for t in times]
    return {
        "schema_version": VERSION, "domain": "graph", "nodes": len(a),
        "laplacian_eigenvalues": evals.tolist(),
        "spectral_gap": float(evals[1]) if len(evals) > 1 else None,
        "heat_return": [{"diffusion_time": t, "return_probability": p} for t, p in zip(times, heat)],
        "geometry_emerged": False,
        "geometry_note": "one finite graph and heat trace do not establish physical 3D geometry or locality",
        "evidence": evidence_gate("graph", {"symmetric_nonnegative_graph": True, "laplacian_psd": True}),
    }


def digest_result(result: dict[str, Any]) -> dict[str, Any]:
    """Hash-only (unsigned) receipt of canonical JSON bytes, never a truth certificate."""
    payload = json.dumps(result, sort_keys=True, separators=(",", ":"), allow_nan=False).encode("utf-8")
    return {**result, "receipt": {"sha256": hashlib.sha256(payload).hexdigest(), "signature_status": "unsigned"}}
