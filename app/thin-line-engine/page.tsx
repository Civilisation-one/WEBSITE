import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import ThinLineKnowledgeGraph from "@/components/ThinLineKnowledgeGraph";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "The Thin Line Engine | Thin Line Theory & Knowledge",
  description:
    "A research prototype mapping distinction, persistence, topology, information and constrained dynamics. Explore the Thin Line research model, its mathematics, test programme and open questions.",
};

const concepts = [
  {
    number: "01",
    title: "Distinction",
    status: "Definition",
    body:
      "Declare observables and a comparison rule before measuring a difference. A distinction is an operational statement about states, not evidence of a new force.",
  },
  {
    number: "02",
    title: "Persistence",
    status: "Measurable quantity",
    body:
      "Measure how long a record or pattern survives a stated perturbation. Report lifetime, recovery and uncertainty against matched controls.",
  },
  {
    number: "03",
    title: "Relations & topology",
    status: "Known mathematics",
    body:
      "Represent interactions on a graph or cell complex. Cycles, holonomy and Z₂ sectors give precise mathematical structures without assuming emergent spacetime.",
  },
  {
    number: "04",
    title: "Information flow",
    status: "Proposed test",
    body:
      "Conditional mutual information can test whether one observable predicts a later basin transition beyond the target's own history.",
  },
];

const stages = [
  { title: "Formal model", body: "Specify states, operators, units and limiting assumptions." },
  { title: "Reproduce", body: "Lock code, seeds, parameters and numerical convergence." },
  { title: "Compare", body: "Beat topology-off, shuffled, matched and established baselines." },
  { title: "Physical mapping", body: "Derive observables in SI units and a distinct, falsifiable prediction." },
];

export default function ThinLineEnginePage() {
  return (
    <div className="siteFrame">
      <SiteHeader />

      <main className={styles.main}>
        <header className={styles.hero}>
          <p className="eyebrow">03 · Research prototype</p>
          <h1>
            The Thin Line <em>Engine</em>
          </h1>
          <p className={styles.lead}>
            A scientific map of distinction, persistence, topology, information,
            and constrained dynamics—clearly separating definitions, known
            mathematics, hypotheses, and unresolved physical claims.
          </p>
          <div className={styles.actions}>
            <a href="#knowledge-map">Explore the knowledge map ↓</a>
            <a href="#research-status">View research status ↓</a>
          </div>
          <div className={styles.heroMark} aria-hidden="true">
            <span />
          </div>
        </header>

        <section className={styles.intro} aria-labelledby="theory-title">
          <div>
            <p className="eyebrow">The framework</p>
            <h2 id="theory-title">From a difference to a testable model</h2>
          </div>
          <p>
            Thin Line is a research programme that studies whether persistent
            distinctions and relational structure can produce useful, measurable
            dynamics. Its mathematical ingredients have different evidence
            levels. An equation defines a model; its physical interpretation
            needs independent tests.
          </p>
        </section>

        <section className={styles.cards} aria-label="Core concepts">
          {concepts.map((item) => (
            <article key={item.number} className={styles.card}>
              <span className={styles.number}>{item.number}</span>
              <span className={styles.status}>{item.status}</span>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
            </article>
          ))}
        </section>

        <section id="knowledge-map" className={styles.map}>
          <ThinLineKnowledgeGraph />
        </section>

        <section className={styles.equation} aria-labelledby="model-title">
          <div>
            <p className="eyebrow">Specified baseline</p>
            <h2 id="model-title">A model you can inspect</h2>
            <p>
              The lattice Hamiltonian is a precise starting point. Its Z₂
              structure belongs to an established model family; assigning it a
              new physical meaning remains a separate claim.
            </p>
          </div>
          <div className={styles.formula}>
            <span>H₀ = −K∑ₚBₚ − Γ∑ₑσₑˣ − λ∑ᵥGᵥ</span>
            <small>
              K, Γ and λ carry units of energy. Terms and observables must be
              defined in a reproducible specification.
            </small>
          </div>
        </section>

        <section
          id="research-status"
          className={styles.research}
          aria-labelledby="research-title"
        >
          <div className={styles.researchHead}>
            <p className="eyebrow">Evidence pathway</p>
            <h2 id="research-title">What would count as progress?</h2>
            <p>
              Advance claims only after each gate has evidence. A visual
              connection on the map is a conceptual dependency, not an empirical
              result.
            </p>
          </div>

          <ol>
            {stages.map((stage, index) => (
              <li key={stage.title}>
                <span>0{index + 1}</span>
                <h3>{stage.title}</h3>
                <p>{stage.body}</p>
              </li>
            ))}
          </ol>

          <details className={styles.openQuestion}>
            <summary>
              Open physical claims <span>+</span>
            </summary>
            <p>
              Emergent geometry, recovery of general relativity or quantum field
              theory, and a new physical prediction have not been demonstrated.
              These require controlled scaling limits, calibrated observables and
              independent replication.
            </p>
          </details>
        </section>

        <p className="honestyNote">
          No graph connection is empirical evidence by itself. Physical claims
          require dimensional consistency, reproducible experiments, unique
          quantitative predictions, and performance beyond simpler models.
        </p>
      </main>

      <footer className="siteFooter">
        <span>© 2026 Civilisation.One</span>
        <span>Research prototype · No execution authority</span>
      </footer>
    </div>
  );
}
