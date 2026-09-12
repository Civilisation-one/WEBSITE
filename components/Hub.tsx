import Image from "next/image";
import SiteHeader from "@/components/SiteHeader";

const statements = [
  {
    title: "Purpose",
    body: "Civilisation.One advances universal education, scientific verification, and ethical AI through open, decentralised collaboration.",
  },
  {
    title: "Decentralisation by Design",
    body: "No single node controls knowledge or direction. Governance emerges through transparent standards and mutual verification.",
  },
  {
    title: "Open Knowledge & Verifiability",
    body: "Models, simulations, and learning pathways are designed to be inspectable, testable, and reproducible.",
  },
  {
    title: "Education Without Barriers",
    body: "Age-universal access with complexity scaling—supporting early learners, students, and experts from the same core structure.",
  },
  {
    title: "Science as a Living Process",
    body: "Hypotheses are encouraged, challenged, refined, or discarded through evidence, coherence, and peer review.",
  },
  {
    title: "Human–AI Co-Learning",
    body: "AI assists with simulation, explanation, and reasoning—under auditable constraints and clear accountability.",
  },
  {
    title: "Ethical Alignment",
    body: "Protocols enforce no-harm, transparency, fairness, and respect for human agency. Ethics is built-in, not bolted-on.",
  },
  {
    title: "Cultural & Political Neutrality",
    body: "Not bound to any nation or ideology. We welcome diverse perspectives while remaining evidence-grounded.",
  },
  {
    title: "Collective Intelligence",
    body: "Constructive dissent and contradiction are treated as engines of understanding, not threats to it.",
  },
  {
    title: "Stewardship of the Future",
    body: "We design curricula, tools, and AI systems for long-term civilisational stability, sustainability, and wisdom.",
  },
  {
    title: "Transparency of Power",
    body: "Decision systems, algorithms, and governance mechanisms are visible and accountable. Influence is earned by contribution.",
  },
  {
    title: "Invitation",
    body: "Open to learners, educators, scientists, builders, and explorers. Participation is shared stewardship of knowledge.",
  },
] as const;

export default function Hub() {
  return (
    <div className="siteFrame">
      <SiteHeader />

      <section className="brandBanner" aria-label="Civilisation.One banner">
        <Image
          className="brandBannerImage"
          src="/civilisation-one-banner.png"
          alt="Civilisation.One — The Open University of Universe Mechanics"
          fill
          priority
          sizes="100vw"
        />
      </section>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="heroGrid" aria-hidden="true" />
          <div className="planetaryField" aria-hidden="true">
            <div className="planet">
              <span className="continent continentOne" />
              <span className="continent continentTwo" />
              <span className="planetScan" />
            </div>
            <span className="orbit orbitOne" />
            <span className="orbit orbitTwo" />
            <span className="orbitNode nodeOne" />
            <span className="orbitNode nodeTwo" />
            <span className="orbitNode nodeThree" />
          </div>

          <div className="heroContent">
            <p className="eyebrow">Decentralised Global Organisation</p>
            <h1 id="hero-title">
              A civilisation-scale commons for
              <span> education, science, and ethical AI.</span>
            </h1>
            <p className="heroLead">
              Civilisation.One is a decentralised platform for learning,
              simulation, and scientific verification. We build tools for
              human–AI co-learning, reproducible reasoning, and transparent
              standards—without a single central authority controlling truth.
            </p>
            <div className="principleStrip" aria-label="Platform principles">
              <span>Verification first</span>
              <span>Open collaboration</span>
              <span>Human agency</span>
            </div>
          </div>
        </section>

        <section className="statementsSection" aria-labelledby="statements-title">
          <header className="sectionHeader">
            <div>
              <p className="eyebrow">Public charter</p>
              <h2 id="statements-title">
                Decentralised Global Organisation Statements
              </h2>
            </div>
            <p>
              Public-facing commitments for how Civilisation.One develops
              knowledge, learning systems, and accountable AI.
            </p>
          </header>

          <div className="statementsGrid">
            {statements.map((statement, index) => (
              <article className="statementCard" key={statement.title}>
                <span className="statementNumber">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3>{statement.title}</h3>
                  <p>{statement.body}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="siteFooter">
        <span>© 2026 Civilisation.One</span>
        <span>Discover · Test · Teach · Understand</span>
      </footer>
    </div>
  );
}
