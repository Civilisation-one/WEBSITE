"use client";

import { useMemo, useState } from "react";
import styles from "./ThinLineKnowledgeGraph.module.css";

type Group = "core" | "mathematics" | "validation" | "hypothesis" | "unresolved";
type NodeId =
  | "tl"
  | "distinction"
  | "persistence"
  | "relations"
  | "topology"
  | "z2"
  | "h0"
  | "record"
  | "tests"
  | "baselines"
  | "simulation"
  | "gates"
  | "geometry"
  | "grqft"
  | "physical";

type GraphNode = {
  id: NodeId;
  label: string;
  group: Group;
  status: string;
  description: string;
  x: number;
  y: number;
};

const knowledgeDocuments = [
  {
    label: "MIRROR reference engine",
    href: "https://github.com/Civilisation-one/WEBSITE/blob/main/docs/MIRROR_REFERENCE_ENGINE.md",
  },
  {
    label: "MIRROR Phase C service",
    href: "https://github.com/Civilisation-one/WEBSITE/blob/main/docs/MIRROR_PHASE_C_SERVICE.md",
  },
];

const nodes: GraphNode[] = [
  {
    id: "tl",
    label: "Thin Line",
    group: "core",
    status: "Research prototype",
    description: "Distinction + persistence + topology + information + constrained dynamics.",
    x: 600,
    y: 350,
  },
  {
    id: "distinction",
    label: "Distinction",
    group: "core",
    status: "Definition",
    description: "Operational difference functional with a frozen comparison relation.",
    x: 410,
    y: 165,
  },
  {
    id: "persistence",
    label: "Persistence",
    group: "core",
    status: "Definition",
    description: "Observable survival or autocorrelation measured by τP or logical-sector lifetime τW.",
    x: 600,
    y: 125,
  },
  {
    id: "relations",
    label: "Relational structure",
    group: "core",
    status: "Definition",
    description: "A graph or cell complex; spacetime is not assumed at this layer.",
    x: 790,
    y: 165,
  },
  {
    id: "topology",
    label: "Topology / holonomy",
    group: "mathematics",
    status: "Known mathematics",
    description: "Cycles, Z₂ flux sectors and connection holonomy.",
    x: 300,
    y: 315,
  },
  {
    id: "z2",
    label: "Z₂ gauge baseline",
    group: "mathematics",
    status: "Established model family",
    description: "Known lattice-gauge substrate: rigorous, but not Thin-Line-specific.",
    x: 265,
    y: 475,
  },
  {
    id: "h0",
    label: "Hamiltonian H₀",
    group: "mathematics",
    status: "Specified baseline",
    description: "H₀ = −KΣBp − ΓΣXe − λΣGv with energy-dimensional couplings.",
    x: 425,
    y: 590,
  },
  {
    id: "record",
    label: "Record coupling",
    group: "hypothesis",
    status: "Unvalidated",
    description: "Candidate extension −JRΣBpZp(R) − hRΣXp(R) makes persistence dynamical.",
    x: 610,
    y: 600,
  },
  {
    id: "tests",
    label: "H1–H3 tests",
    group: "hypothesis",
    status: "Preregister",
    description: "Sector lifetime, deletion recovery and finite-size scaling must beat strong baselines.",
    x: 815,
    y: 555,
  },
  {
    id: "baselines",
    label: "Comparator hierarchy",
    group: "validation",
    status: "Mandatory",
    description: "Random, Markov, topology-off, known-physics, matched, ablation and shuffled controls.",
    x: 925,
    y: 415,
  },
  {
    id: "simulation",
    label: "Reproducible simulation",
    group: "validation",
    status: "Required",
    description: "Locked environment, seeds, convergence, checksums and immutable outputs.",
    x: 925,
    y: 245,
  },
  {
    id: "gates",
    label: "Scientific gates",
    group: "validation",
    status: "Current: A → B",
    description: "Mathematics → reproducibility → comparative value → physical mapping → independent evidence.",
    x: 740,
    y: 275,
  },
  {
    id: "geometry",
    label: "Emergent geometry",
    group: "unresolved",
    status: "Unproven",
    description: "Requires a metric estimator, scaling result and comparator test.",
    x: 465,
    y: 390,
  },
  {
    id: "grqft",
    label: "GR / QFT recovery",
    group: "unresolved",
    status: "Not demonstrated",
    description: "Requires a controlled continuum limit and observable correspondence.",
    x: 470,
    y: 490,
  },
  {
    id: "physical",
    label: "Physical prediction",
    group: "unresolved",
    status: "Not reached",
    description: "Needs calibrated SI mapping and a risky out-of-sample prediction.",
    x: 760,
    y: 420,
  },
];

const links: Array<[NodeId, NodeId]> = [
  ["tl", "distinction"],
  ["tl", "persistence"],
  ["tl", "relations"],
  ["tl", "topology"],
  ["topology", "z2"],
  ["z2", "h0"],
  ["h0", "record"],
  ["record", "tests"],
  ["tests", "baselines"],
  ["simulation", "baselines"],
  ["simulation", "gates"],
  ["baselines", "gates"],
  ["relations", "geometry"],
  ["geometry", "grqft"],
  ["gates", "physical"],
  ["physical", "grqft"],
  ["tl", "gates"],
];

const colours: Record<Group, string> = {
  core: "#55b7ff",
  mathematics: "#9f8cff",
  validation: "#43d99e",
  hypothesis: "#f2b866",
  unresolved: "#ff6f83",
};

export default function ThinLineKnowledgeGraph() {
  const [selectedId, setSelectedId] = useState<NodeId>("tl");
  const selected = nodes.find((node) => node.id === selectedId) ?? nodes[0];
  const neighbours = useMemo(
    () =>
      new Set<string>(
        links.flatMap(([source, target]) =>
          source === selectedId || target === selectedId ? [source, target] : [],
        ),
      ),
    [selectedId],
  );
  const byId = Object.fromEntries(nodes.map((node) => [node.id, node])) as Record<NodeId, GraphNode>;

  return (
    <section className={styles.section} aria-labelledby="knowledge-graph-title">
      <header className={styles.header}>
        <div>
          <p>Scientific dependency map</p>
          <h2 id="knowledge-graph-title">Interactive knowledge graph</h2>
        </div>
        <span>Select a node to inspect its evidence status and direct dependencies.</span>
      </header>

      <div className={styles.legend} aria-label="Knowledge graph categories">
        {(Object.keys(colours) as Group[]).map((group) => (
          <span key={group}>
            <i style={{ background: colours[group] }} />
            {group}
          </span>
        ))}
      </div>

      <div className={styles.workspace}>
        <svg className={styles.graph} viewBox="0 0 1200 700" role="img" aria-label="Thin Line scientific knowledge graph">
          {links.map(([source, target]) => {
            const a = byId[source];
            const b = byId[target];

            return (
              <line
                key={`${source}-${target}`}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                className={`${styles.link} ${source === selectedId || target === selectedId ? styles.linkActive : ""}`}
              />
            );
          })}

          {nodes.map((node) => (
            <g
              key={node.id}
              className={`${styles.node} ${neighbours.has(node.id) ? styles.connected : ""} ${node.id === selectedId ? styles.selected : ""}`}
              transform={`translate(${node.x} ${node.y})`}
              role="button"
              tabIndex={0}
              aria-label={`${node.label}: ${node.status}`}
              onClick={() => setSelectedId(node.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setSelectedId(node.id);
                }
              }}
            >
              <circle r={node.id === "tl" ? 21 : 14} fill={colours[node.group]} />
              <text x="22" y="5">{node.label}</text>
            </g>
          ))}
        </svg>

        <aside className={styles.inspector} aria-live="polite">
          <p>{selected.group}</p>
          <h3>{selected.label}</h3>
          <span>{selected.description}</span>
          <dl>
            <div>
              <dt>Evidence status</dt>
              <dd>{selected.status}</dd>
            </div>
            <div>
              <dt>Knowledge gallery</dt>
              <dd>
                <ul className={styles.documents}>
                  {knowledgeDocuments.map((document) => (
                    <li key={document.href}>
                      <a href={document.href} target="_blank" rel="noreferrer">
                        {document.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          </dl>
        </aside>
      </div>
    </section>
  );
}
