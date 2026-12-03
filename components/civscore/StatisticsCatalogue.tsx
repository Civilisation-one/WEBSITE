"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { LiveConnectorResult, LiveConnectorsPayload } from "@/lib/connectors/live";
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

type MergedConnector = StatisticsConnector & {
  live?: LiveConnectorResult;
};

function statusLabel(item: MergedConnector): string {
  return item.status ?? (item.integration === "LIVE_API" ? "ADAPTER READY · NO DATA" : "NOT CONNECTED");
}

function formatObservation(item: MergedConnector): string | null {
  const obs = item.live?.record?.observation;
  if (!obs || obs.value === null) return null;
  const formatted = obs.value.toLocaleString("en-GB", { maximumFractionDigits: 2 });
  return `${formatted} ${obs.unit} (${obs.period}, ${obs.geography})`;
}

function ConnectorTable({ items }: { items: MergedConnector[] }) {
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
          {items.map((item) => {
            const liveObservation = formatObservation(item);
            return (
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
                  {liveObservation && <small>{liveObservation}</small>}
                  {!liveObservation && item.live?.error && <small>{item.live.error}</small>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function QualityPanel({ items }: { items: MergedConnector[] }) {
  const connected = items.filter((item) => item.integration !== "NOT_CONNECTED");
  const wave = items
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
                <b>{items.filter((item) => item.status === status).length}</b>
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
            <li key={item.id}><strong>{item.provider}</strong> · {item.integrationMethod ?? item.integration} · {item.integration === "SNAPSHOT" ? "SNAPSHOT" : "API ADAPTER"} · {statusLabel(item)}</li>
          ))}
        </ul>
        <p>{items.length - connected.length} catalogue entries still have no operational adapter or snapshot.</p>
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
  const [livePayload, setLivePayload] = useState<LiveConnectorsPayload | null>(null);
  const [loadingLive, setLoadingLive] = useState(true);

  const loadLive = useCallback(async () => {
    setLoadingLive(true);
    try {
      const response = await fetch("/api/connectors/statistics", { cache: "no-store" });
      if (response.ok) {
        const data = (await response.json()) as LiveConnectorsPayload;
        setLivePayload(data);
      }
    } catch {
      // Keep baseline catalogue state if live probe fails client-side.
    } finally {
      setLoadingLive(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/connectors/statistics", { cache: "no-store" })
      .then((response) => (response.ok ? (response.json() as Promise<LiveConnectorsPayload>) : null))
      .then((data) => {
        if (active && data) setLivePayload(data);
      })
      .catch(() => {
        // Keep baseline catalogue state if live probe fails client-side.
      })
      .finally(() => {
        if (active) setLoadingLive(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const mergedConnectors = useMemo<MergedConnector[]>(() => {
    if (!livePayload) return STATISTICS_CONNECTORS;
    const byId = new Map(livePayload.connectors.map((item) => [item.id, item]));
    return STATISTICS_CONNECTORS.map((connector) => {
      const live = byId.get(connector.id);
      if (!live) return connector;
      return {
        ...connector,
        integration: live.integration,
        status: live.status,
        live,
      };
    });
  }, [livePayload]);

  const items = useMemo(() => {
    const scoped = tab === "ALL" || tab === "QUALITY"
      ? mergedConnectors
      : mergedConnectors.filter((item) => item.system === tab);
    const needle = query.trim().toLowerCase();
    if (!needle) return scoped;
    return scoped.filter((item) =>
      [item.provider, item.coverage, item.parameters, item.accessNote ?? ""]
        .some((field) => field.toLowerCase().includes(needle)));
  }, [mergedConnectors, tab, query]);

  return (
    <section className="connectorCatalogue">
      <div className="connectorLiveBar">
        <span>
          {livePayload
            ? `Live probe: ${livePayload.summary.live} live · ${livePayload.summary.unavailable} unavailable · ${livePayload.summary.notConnected} not connected`
            : loadingLive
              ? "Checking live open API connectors…"
              : "Live status pending"}
        </span>
        <button type="button" onClick={() => void loadLive()} disabled={loadingLive}>
          {loadingLive ? "Refreshing…" : "Refresh live data"}
        </button>
      </div>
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
          <QualityPanel items={mergedConnectors} />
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
