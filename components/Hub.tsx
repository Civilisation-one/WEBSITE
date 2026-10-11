import Image from "next/image";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";

const platformModules = [
  {
    index: "01",
    name: "API Keys",
    discipline: "Agent orchestration",
    description:
      "Inspect provider capabilities, routing policy, and deny-by-default execution boundaries.",
    href: "/api-keys",
  },
  {
    index: "02",
    name: "DePIN",
    discipline: "Physical infrastructure",
    description:
      "Enter the platform surface for decentralised physical infrastructure coordination.",
    href: "/depin",
  },
  {
    index: "03",
    name: "The Thin Line Engine",
    discipline: "Knowledge verification",
    description:
      "Navigate evidence, relationships, and contradictions across an inspectable knowledge graph.",
    href: "/thin-line-engine",
  },
  {
    index: "04",
    name: "MirrorME",
    discipline: "Auditable reflection",
    description:
      "Turn a consented goal into a memory-aware router request and an auditable response.",
    href: "/mirrorme",
  },
  {
    index: "05",
    name: "CivScore",
    discipline: "Global node map",
    description:
      "Explore the worldwide capital-node layer on an interactive, selectable 3D Earth.",
    href: "/dashboard/civscore",
    featured: true,
  },
] as const;

const architectureComponents = [
  ["Civilisation.One Global Hub", "Main platform and dashboard"],
  ["MirrorME", "Personal AI, identity, memory and goals"],
  ["MKONE Router", "Multi-model orchestration and specialist routing"],
  ["Thin Line Engine", "Validation, uncertainty, evidence and provenance"],
  ["MK3A", "Security, cryptography, identity and authorisation"],
  ["CivScore / CV1 Score", "Contribution, trust and achievement scoring"],
  ["DePIN / Observer Nodes", "Distributed physical and data infrastructure"],
  ["Country / GOV Nodes", "National and institutional coordination"],
  ["Knowledge & Research Layer", "Verified science, datasets and experiments"],
  ["Education Layer", "Learning, skills and knowledge development"],
  ["Governance Layer", "Permissions, councils, policies and audit"],
  ["Quantum AI / QVIREAX", "Experimental quantum-computing architecture"],
  ["UTS / Universal Contract Layer", "Standard intent, transaction and action contracts"],
  ["Identity / DID Layer", "Decentralised identity and credentials"],
  ["Audit / Receipt Layer", "Signed immutable decision and action records"],
  ["Global Globe / Node Map", "Interactive Earth interface for platform nodes"],
  ["Website / Public Portal", "Civilisation.One public-facing interface"],
  ["Developer / API Layer", "APIs, SDKs, integrations and repositories"],
  ["Charity / Humanitarian Layer", "Donations and public-benefit programmes"],
  ["Admin / Operations Dashboard", "Deployment, health, security and operations"],
] as const;

const platformFlow = [
  "User",
  "MirrorME",
  "MKONE",
  "Tools / Knowledge",
  "Thin Line validation",
  "MK3A authority",
  "Action / Abstention",
  "Signed Receipt",
] as const;

const statements = [
  {
    title: "Purpose",
    body: "Civilisation.One is a developing public-benefit ecosystem for education, science, engineering, and human–AI collaboration. We aim to connect people and knowledge through open standards, shared infrastructure, accountable governance, and verifiable evidence.",
  },
  {
    title: "Decentralisation by Design",
    body: "Distributed governance is an objective, not an established property of the platform. Powers, access boundaries, appeals, and changes must be documented and verifiable before decentralisation is claimed.",
  },
  {
    title: "AI and human authority",
    body: "AI-generated output is a proposal, not verified knowledge or permission to act. Important actions require the applicable human approval, system policy, and access controls.",
  },
  {
    title: "Evidence and verification",
    body: "Claims should identify their evidence, assumptions, provenance, and limitations. Agreement between AI models is not independent scientific verification; tests, calculations, appropriate evidence, or external review are needed.",
  },
  {
    title: "Working software",
    body: "Implemented and demonstrated in a reproducible environment. This label applies only to the named capability, not automatically to the whole platform or its production readiness.",
  },
  {
    title: "Tested prototype",
    body: "A limited implementation with documented tests and known limitations.",
  },
  {
    title: "Specification",
    body: "An architecture or contract is defined, but the capability is not yet fully implemented.",
  },
  {
    title: "Research hypothesis",
    body: "A claim requiring mathematical, computational, or empirical evaluation under an appropriate, declared standard.",
  },
  {
    title: "Planned",
    body: "An intended future capability without sufficient implementation evidence.",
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
            <Link className="heroAction" href="/dashboard/civscore">
              <span>Explore the CivScore globe</span>
              <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </section>

        <section className="platformIndexSection" aria-labelledby="platform-index-title">
          <header className="sectionHeader platformIndexHeader">
            <div>
              <p className="eyebrow">Platform dashboard</p>
              <h2 id="platform-index-title">Platform Index</h2>
            </div>
            <p>
              Five focused interfaces share one Civilisation.One design system.
              Open a module to inspect its current, honestly labelled state.
            </p>
          </header>

          <nav className="platformIndexGrid" aria-label="Platform modules">
            {platformModules.map((module) => (
              <Link
                className={`platformModuleCard${
                  "featured" in module && module.featured
                    ? " platformModuleCardFeatured"
                    : ""
                }`}
                href={module.href}
                key={module.href}
              >
                <span className="platformModuleIndex">{module.index}</span>
                <span className="platformModuleDiscipline">
                  {module.discipline}
                </span>
                <strong>{module.name}</strong>
                <span className="platformModuleDescription">
                  {module.description}
                </span>
                <span className="platformModuleOpen">
                  Open module <span aria-hidden="true">↗</span>
                </span>
              </Link>
            ))}
          </nav>

          <div className="architectureOverview">
            <header className="architectureHeader">
              <div>
                <p className="eyebrow">System architecture</p>
                <h3>Main platform components</h3>
              </div>
              <p>
                An architectural index, not a claim that every subsystem is
                production-ready or connected.
              </p>
            </header>

            <ol className="architectureGrid">
              {architectureComponents.map(([name, description], index) => (
                <li key={name}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <strong>{name}</strong>
                    <p>{description}</p>
                  </div>
                </li>
              ))}
            </ol>

            <section className="platformFlowPanel" aria-labelledby="platform-flow-title">
              <header>
                <p className="eyebrow">Canonical platform flow</p>
                <h3 id="platform-flow-title">Intent to auditable outcome</h3>
              </header>
              <ol aria-label="Civilisation.One intent-to-receipt sequence">
                {platformFlow.map((stage, index) => (
                  <li key={stage}>
                    <span>{String(index + 1).padStart(2, "0")}</span>
                    <strong>{stage}</strong>
                  </li>
                ))}
              </ol>
            </section>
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
