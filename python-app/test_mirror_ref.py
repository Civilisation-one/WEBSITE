import numpy as np
import pytest

from mirror_ref import (
    InputError, digest_result, evidence_gate, graph_reference, lattice_reference,
    quantum_reference, refines, sinc_kernel,
)


def test_kernel_zero_phase_first_null():
    assert sinc_kernel(0, 7, 2) == pytest.approx(1)
    frequency = 0.35
    assert sinc_kernel(frequency, 3, 1) == pytest.approx(
        np.exp(1j * frequency * 2.5) * np.sinc(frequency * 3 / (2 * np.pi))
    )
    assert abs(sinc_kernel(2 * np.pi / 3, 3)) < 1e-14


def test_quantum_degenerate_coherence_and_reference():
    h = np.diag([0, 0, 2])
    state = np.array([1, 1, 0], complex) / np.sqrt(2)
    rho = np.outer(state, state.conj())
    obs = np.array([[0, 1, 0], [1, 0, 0], [0, 0, 0]])
    ref = np.eye(3) / 3
    result = quantum_reference(h, rho, {"coherence": obs}, ref, {"coherence": 1}, 4)
    assert result["observables"]["coherence"]["infinite_average"] == pytest.approx(1)
    assert result["memory_infinity"] == pytest.approx(1)
    assert result["evidence"]["thin_line_physics_confirmed"] is False


def test_quantum_nondegenerate_matches_direct_time_integral():
    h = np.diag([0, 2])
    rho = np.array([[0.5, 0.5], [0.5, 0.5]])
    x = np.array([[0, 1], [1, 0]])
    result = quantum_reference(h, rho, {"x": x}, np.eye(2) / 2, {"x": 1}, 3, start=0.4)
    times = np.linspace(0.4, 3.4, 30001)
    numerical = float(np.trapezoid(np.cos(2 * times), times) / 3)
    assert result["observables"]["x"]["finite_average"] == pytest.approx(numerical, abs=2e-9)
    assert result["observables"]["x"]["infinite_average"] == pytest.approx(0)


def test_quantum_degenerate_basis_rotation():
    h = np.diag([1, 1, 3]); rho = np.diag([1, 0, 0]); obs = np.diag([2, 0, -1])
    theta = 0.32
    u = np.array([[np.cos(theta), -np.sin(theta), 0],
                  [np.sin(theta), np.cos(theta), 0], [0, 0, 1]])
    a = quantum_reference(h, rho, {"o": obs}, np.eye(3)/3, {"o": 1}, 4)
    b = quantum_reference(u @ h @ u.T, u @ rho @ u.T,
                          {"o": u @ obs @ u.T}, np.eye(3)/3, {"o": 1}, 4)
    assert a["memory_infinity"] == pytest.approx(b["memory_infinity"])


def test_invalid_reference_or_zero_scale_rejected():
    with pytest.raises(InputError):
        quantum_reference([[0, 0], [0, 1]], [[1, 0], [0, 0]], {"o": np.eye(2)},
                          [[2, 0], [0, -1]], {"o": 1}, 2)
    with pytest.raises(InputError):
        quantum_reference(np.eye(2), np.eye(2)/2, {"o": np.eye(2)},
                          np.eye(2)/2, {"o": 0}, 2)


def test_partition_refinement_requires_containment_not_block_count():
    assert refines((0, 1, 2, 3), (0, 0, 1, 1))
    assert not refines((0, 1, 0, 1), (0, 0, 1, 1))


def test_annealed_vs_quenched_and_seed_reproducibility():
    config = dict(initial=[-1, -1, 1, 1], lam=3.2, kappa=0.05,
                  threshold=0.3, steps=10, seed=41, noise_sigma=0.01)
    a = lattice_reference(**config, noise_kind="annealed")
    b = lattice_reference(**config, noise_kind="annealed")
    c = lattice_reference(**config, noise_kind="quenched")
    assert a == b
    assert a["noise_kind"] != c["noise_kind"]
    assert a["evidence"]["scientific_status"] == "computed_not_validated"


def test_graph_laplacian_and_no_geometry_claim():
    result = graph_reference([[0, 1, 0], [1, 0, 1], [0, 1, 0]], [0.1, 1, 5])
    assert result["spectral_gap"] == pytest.approx(1)
    assert result["geometry_emerged"] is False
    assert result["heat_return"][0]["return_probability"] > result["heat_return"][1]["return_probability"]


def test_evidence_gate_and_digest_fail_closed():
    gate = evidence_gate("quantum", {"solver": True}, registered=True, matched_controls=True)
    assert gate["scientific_status"] == "computed_not_validated"
    assert gate["thin_line_physics_confirmed"] is False
    a = {"a": 1, "b": [2, 3]}
    assert digest_result(a)["receipt"] == digest_result(a)["receipt"]
    assert digest_result({"a": 2})["receipt"] != digest_result(a)["receipt"]
