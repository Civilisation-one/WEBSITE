"use client";

import { useMemo, useState } from "react";
import {
  K_COMPONENTS,
  PIPELINE,
  SOURCE_STATUSES,
  STATISTICS_CONNECTORS,
  type MeasurementSystem,
  type StatisticsConnector,
} from "@/lib/connectors/statistics";

const TABS = [
  { id: "ALL", label: "All Sources" },
  { id: "KOWALSKI_M", label: "Kowalski M" },
  { id: "KARDASHEV_K", label: "Kardashev K" },
  { id: "INTERACTION", label: "Interactions" },
  { id: "QUALITY", label: "Data Quality" },
] as const;
type TabId = (typeof TABS)[number]["id"];

const SYSTEM_LABEL: Record<MeasurementSystem, string> = {
  KOWALSKI_M: "M",
  KARDASHEV_K: "K",
  INTERACTION: "I",
};

const TAB_NOTES: Partial<Record<TabId, string>> = {
  KOWALSKI_M:
    "Human and population outcomes. Education, health, trust and research are separate observable indicators that contribute evidence; none is a direct measurement of wisdom.",
  KARDASHEV_K:
    "Technology, energy and infrastructure. AI belongs here, and its performance is never evidence of human cognition or wisdom.",
  INTERACTION:
    "Measurable effects between living and technological systems. These support relationship records and never merge M and K.",
};

function statusLabel(item: StatisticsConnector): string {
  return item.status ?? (item.integration === "LIVE_API" ? "ADAPTER READY · NO DATA" : "NOT CONNECTED");
}

function ConnectorTable({ items }: { items: StatisticsConnector[] }) {
  if (!items.length) {
    return <p className="connectorEmpty">No sources match this search.</p>;
  }
  return (
    <div className="kkfScaleTableWrap">
      <table className="kkfScaleTable connectorTable">
        <thead>
          <tr>
            <th scope="col">Source</th>
            <th scope="col">System</th>
            <th scope="col">Statistical coverage</th>
            <th scope="col">Proposed parameters</th>
            <th scope="col">Wave</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <th scope="row">
                <a href={item.url} target="_blank" rel="noreferrer">{item.provider}</a>
                {item.accessNote && <small>{item.accessNote}</small>}
              </th>
              <td><b>{SYSTEM_LABEL[item.system]}</b></td>
              <td>{item.coverage}</td>
              <td>{item.parameters}</td>
              <td>
                {item.wavePriority === null ? "—" : `#${item.wavePriority}`}
                {item.integrationMethod && <small>{item.integrationMethod}</small>}
              </td>
              <td>
                <span className={`connectorStatus connectorStatus${item.status ?? "NONE"}`}>
                  {statusLabel(item)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function QualityPanel() {
  const connected = STATISTICS_CONNECTORS.filter((item) => item.integration !== "NOT_CONNECTED");
  const wave = STATISTICS_CONNECTORS
    .filter((item) => item.wavePriority !== null)
    .sort((a, b) => a.wavePriority! - b.wavePriority!);
  return (
    <div className="connectorQuality">
      <section>
        <h3>Source status labels</h3>
        <p>A successful API response does not make a statistic verified.</p>
        <dl className="connectorStatusList">
          {Object.entries(SOURCE_STATUSES).map(([status, meaning]) => (
            <div key={status}>
              <dt><span className={`connectorStatus connectorStatus${status}`}>{status}</span></dt>
              <dd>
                {meaning}
                <b>{STATISTICS_CONNECTORS.filter((item) => item.status === status).length}</b>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h3>Operational adapters</h3>
        <p>Adapter availability means a retrieval path is implemented. It does not mean the latest source value has been retrieved, independently checked or approved for scoring.</p>
        <ul className="connectorList">
          {connected.map((item) => (
            <li key={item.id}><strong>{item.provider}</strong> · {item.integrationMethod} · {item.integration === "SNAPSHOT" ? "SNAPSHOT" : "API ADAPTER"} · {statusLabel(item)}</li>
          ))}
        </ul>
        <p>{STATISTICS_CONNECTORS.length - connected.length} catalogue entries still have no operational adapter or snapshot.</p>
      </section>

      <section>
        <h3>First integration wave</h3>
        <ol className="connectorList">
          {wave.map((item) => (
            <li key={item.id}>
              <strong>{item.provider}</strong> · {SYSTEM_LABEL[item.system]} · {item.integrationMethod}
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h3>Separate K components</h3>
        <p>Watts, FLOPS, robots, network coverage and manufacturing output are different quantities and are never added together.</p>
        <ul className="connectorList">
          {K_COMPONENTS.map((component) => (
            <li key={component.id}><strong>{component.id}</strong> · {component.measures}</li>
          ))}
        </ul>
      </section>

      <section className="connectorPipelineSection">
        <h3>Traceability</h3>
        <p className="connectorPipeline">
          {PIPELINE.map((step, index) => (
            <span key={step}>{step}{index < PIPELINE.length - 1 && <b aria-hidden="true">→</b>}</span>
          ))}
        </p>
        <p>No source writes directly to K, M or the asymmetry output.</p>
      </section>
    </div>
  );
}

export default function StatisticsCatalogue() {
  const [tab, setTab] = useState<TabId>("ALL");
  const [query, setQuery] = useState("");

  const items = useMemo(() => {
    const scoped = tab === "ALL" || tab === "QUALITY"
      ? STATISTICS_CONNECTORS
      : STATISTICS_CONNECTORS.filter((item) => item.system === tab);
    const needle = query.trim().toLowerCase();
    if (!needle) return scoped;
    return scoped.filter((item) =>
      [item.provider, item.coverage, item.parameters, item.accessNote ?? ""]
        .some((field) => field.toLowerCase().includes(needle)));
  }, [tab, query]);

  return (
    <section className="connectorCatalogue">
      <div className="connectorTabs" role="tablist" aria-label="Connector catalogue views">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`connector-tab-${item.id}`}
            aria-selected={tab === item.id}
            aria-controls="connector-panel"
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div id="connector-panel" role="tabpanel" aria-labelledby={`connector-tab-${tab}`}>
        {tab === "QUALITY" ? (
          <QualityPanel />
        ) : (
          <>
            {TAB_NOTES[tab] && <p className="connectorNote">{TAB_NOTES[tab]}</p>}
            <label className="connectorSearch">
              <span>Search sources</span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Provider, coverage or parameter"
              />
            </label>
            <ConnectorTable items={items} />
          </>
        )}
      </div>
    </section>
  );
}
