import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "MIRROR Scientific Reference Engine | Civilisation.One",
  description: "Multi-domain quantum, lattice and graph research with separate Thin Line evidence gates.",
};

const domains = [
  {
    id: "Q-01", name: "Quantum memory", stage: "Reference implementation",
    description: "Finite-dimensional exact diagonalisation, finite-time sinc filtering, degenerate-block averages and reference-relative residuals.",
    outputs: "K(T), ΔO(T), M(T), energy-basis IPR",
    caution: "Positive memory is not itself evidence of a scar.",
  },
  {
    id: "L-02", name: "Lattice and partition dynamics", stage: "Reference implementation",
    description: "Coupled-map recursion, true partition containment, interface births/deaths, and explicitly separate annealed and quenched noise.",
    outputs: "Refinement, birth/death counts, total variation",
    caution: "No sharpening transition or scar lifetime has been established.",
  },
  {
    id: "G-03", name: "Graph / locality diagnostics", stage: "Reference implementation",
    description: "Finite graph Laplacian eigenvalues and heat-return diagnostics without imposing three-dimensional space.",
    outputs: "Eigenvalues, spectral gap, heat return",
    caution: "Graph statistics do not by themselves prove spacetime emergence.",
  },
] as const;

const gates = [
  ["01", "Mathematical invariants", "Numerical tests only"],
  ["02", "Frozen preregistration", "Not integrated"],
  ["03", "Matched chaotic / scar controls", "Not integrated"],
  ["04", "Convergence and uncertainty", "Pending full study"],
  ["05", "Independent reproduction", "Not established"],
  ["06", "Thin Line distinctive prediction", "Not validated"],
] as const;

export default function MirrorPage() {
  return (
    <div className="siteFrame" style={{ background: "#050811", minHeight: "100vh", color: "#edf5ff" }}>
      <SiteHeader />
      <main style={{ width: "min(1200px, calc(100% - 40px))", margin: "clamp(40px, 6vw, 80px) auto 100px" }}>
        <header style={{ maxWidth: 920, marginBottom: 48 }}>
          <p className="eyebrow">Civilisation.One · research architecture · v0.1</p>
          <h1 style={{ fontSize: "clamp(2.6rem, 7vw, 5.5rem)", lineHeight: 1.03, margin: "16px 0", letterSpacing: "-0.045em" }}>
            MIRROR <span style={{ color: "#7ddcc9" }}>reference engine</span>
          </h1>
          <p style={{ maxWidth: 760, lineHeight: 1.8, color: "#b2c3d7", fontSize: "1.1rem" }}>
            Three independent scientific domains, one transparent evidence boundary. Compute diagnostics first;
            test physical hypotheses against registered references and matched controls separately.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 24 }}>
            <span style={chip}>Python reference library</span>
            <span style={chip}>No public compute endpoint</span>
            <span style={{ ...chip, borderColor: "#bd8451", color: "#ffd8aa" }}>Physical validation pending</span>
          </div>
        </header>

        <section aria-labelledby="domains-title" style={{ marginBottom: 64 }}>
          <p className="eyebrow">01 / independent domain adapters</p>
          <h2 id="domains-title" style={{ fontSize: "2rem", margin: "8px 0 24px" }}>Reference calculations</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))", gap: 18 }}>
            {domains.map((domain) => (
              <article key={domain.id} style={{ border: "1px solid #284258", background: "linear-gradient(150deg, #122435, #0a1421)", padding: 25, borderRadius: 16, display: "flex", flexDirection: "column", gap: 16 }}>
                <span style={{ color: "#72d3cb", fontSize: ".8rem", letterSpacing: ".12em" }}>{domain.id} · {domain.stage}</span>
                <h3 style={{ fontSize: "1.35rem", margin: 0 }}>{domain.name}</h3>
                <p style={{ color: "#bac9d9", lineHeight: 1.65, margin: 0 }}>{domain.description}</p>
                <p style={{ color: "#9ae4db", fontSize: ".9rem", margin: "auto 0 0" }}>{domain.outputs}</p>
                <p style={{ borderTop: "1px solid #284258", paddingTop: 14, fontSize: ".88rem", lineHeight: 1.6, color: "#ffcd93", margin: 0 }}>Gate: {domain.caution}</p>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="pipeline-title" style={{ marginBottom: 64 }}>
          <p className="eyebrow">02 / candidate Thin Line Engine upgrade</p>
          <h2 id="pipeline-title" style={{ fontSize: "2rem", margin: "8px 0 16px" }}>Evidence gates</h2>
          <p style={{ color: "#b2c3d7", lineHeight: 1.75, maxWidth: 780 }}>
            The reference library can report computed numerical diagnostics. It cannot confer scientific authority,
            certify scar excess or confirm Thin Line physics. Missing checks are shown rather than silently passed.
          </p>
          <ol style={{ listStyle: "none", padding: 0, marginTop: 24, display: "grid", gap: 10 }}>
            {gates.map(([id, name, status]) => (
              <li key={id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16, border: "1px solid #26394b", background: "#0b1725", borderRadius: 10, padding: "14px 18px" }}>
                <span><span style={{ color: "#7ddcc9", paddingRight: 16 }}>{id}</span>{name}</span>
                <span style={{ color: "#ffcd93", fontSize: ".9rem" }}>{status}</span>
              </li>
            ))}
          </ol>
        </section>

        <section style={{ border: "1px solid #42675f", background: "#0b282b", borderRadius: 16, padding: "28px clamp(18px, 4vw, 36px)" }} aria-labelledby="implementation-title">
          <p className="eyebrow">03 / engineering boundary</p>
          <h2 id="implementation-title" style={{ margin: "8px 0 16px" }}>What is implemented?</h2>
          <p style={{ color: "#c4dcd7", lineHeight: 1.8 }}>
            Python reference functions and numerical unit fixtures live in <code>python-app/mirror_ref.py</code> and <code>python-app/test_mirror_ref.py</code>.
            This page is a research entry, not a live solver dashboard. Study registry, authorised FastAPI jobs,
            signed receipts, physical scar controls and deployed compute are future milestones.
          </p>
          <Link href="/thin-line-engine" style={{ display: "inline-block", color: "#9cf4e1", textDecoration: "underline", textUnderlineOffset: 5, marginTop: 12 }}>
            Open the Thin Line Engine →
          </Link>
        </section>
      </main>
      <footer className="siteFooter"><span>© 2026 Civilisation.One</span><span>Research prototype · No execution authority</span></footer>
    </div>
  );
}

const chip = { display: "inline-flex", alignItems: "center", padding: "8px 12px", border: "1px solid #315d61", borderRadius: 999, color: "#a5e8dc", fontSize: ".8rem" } as const;
