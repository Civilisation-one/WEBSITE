"use client";

import { useEffect, useState, type PointerEvent } from "react";
import { countryEnergyAverage, ENERGY_SOURCE, globalEnergyKSeries } from "@/lib/civscore/energy";
import type { LiveConnectorsPayload } from "@/lib/connectors/live";

const series = globalEnergyKSeries();
const countryAverage = countryEnergyAverage();
const first = series[0];
const latest = series[series.length - 1];

const WIDTH = 300;
const HEIGHT = 112;
const PAD = { top: 14, right: 34, bottom: 18, left: 30 };
const STEP = 0.02;
const yMin = Math.floor(Math.min(...series.map((p) => p.energyIndex)) / STEP) * STEP;
const yMax = Math.ceil(Math.max(...series.map((p) => p.energyIndex)) / STEP) * STEP;
const ticks = Array.from({ length: Math.round((yMax - yMin) / STEP) + 1 }, (_, i) => yMin + i * STEP);

const x = (year: number) =>
  PAD.left + ((year - first.year) / (latest.year - first.year)) * (WIDTH - PAD.left - PAD.right);
const y = (value: number) =>
  PAD.top + (1 - (value - yMin) / (yMax - yMin)) * (HEIGHT - PAD.top - PAD.bottom);
const path = series
  .map((p, i) => `${i ? "L" : "M"}${x(p.year).toFixed(1)},${y(p.energyIndex).toFixed(1)}`)
  .join("");

const formatK = (value: number) => value.toFixed(3);
const formatTWh = (value: number) => value.toLocaleString("en-GB", { maximumFractionDigits: 0 });

/**
 * Collective global CivScore. Only the world energy system's K_E can be
 * published; global M, composite K and asymmetry stay unavailable.
 */
export default function GlobalScorePanel() {
  const [active, setActive] = useState<number | null>(null);
  const [liveFeed, setLiveFeed] = useState<LiveConnectorsPayload | null>(null);
  const point = active === null ? null : series[active];

  useEffect(() => {
    let activeMount = true;
    fetch("/api/connectors/statistics", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<LiveConnectorsPayload>) : null))
      .then((data) => {
        if (activeMount && data) setLiveFeed(data);
      })
      .catch(() => {
        // Keep static series if live connector feed is unavailable.
      });
    return () => {
      activeMount = false;
    };
  }, []);

  function handlePointer(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const svgX = ((event.clientX - box.left) / box.width) * WIDTH;
    const ratio = (svgX - PAD.left) / (WIDTH - PAD.left - PAD.right);
    const index = Math.round(ratio * (series.length - 1));
    setActive(Math.max(0, Math.min(series.length - 1, index)));
  }

  return (
    <aside className="civscoreGlobal" aria-labelledby="civscore-global-title">
      <div className="civscoreGlobalHeader">
        <span className="civscoreEyebrow" id="civscore-global-title">Collective global CivScore</span>
        <span className="civscoreMeasurementStatus">ENERGY DATA ONLY</span>
      </div>

      <div className="civscoreGlobalHero">
        <strong>{formatK(latest.energyIndex)}</strong>
        <span>
          World K_E · Energy, {latest.year}
          <small>+{formatK(latest.energyIndex - first.energyIndex)} since {first.year}</small>
        </span>
      </div>

      <div className="civscoreGlobalChart">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-label={`World energy index K_E from ${first.year} (${formatK(first.energyIndex)}) to ${latest.year} (${formatK(latest.energyIndex)})`}
          onPointerMove={handlePointer}
          onPointerDown={handlePointer}
          onPointerLeave={() => setActive(null)}
        >
          {ticks.map((tick) => (
            <g key={tick} className="civscoreGlobalGrid">
              <line x1={PAD.left} x2={WIDTH - PAD.right} y1={y(tick)} y2={y(tick)} />
              <text x={PAD.left - 5} y={y(tick)} dy="0.32em" textAnchor="end">{tick.toFixed(2)}</text>
            </g>
          ))}
          <text className="civscoreGlobalAxis" x={x(first.year)} y={HEIGHT - 3} textAnchor="start">{first.year}</text>
          <text className="civscoreGlobalAxis" x={x(latest.year)} y={HEIGHT - 3} textAnchor="end">{latest.year}</text>

          <path className="civscoreGlobalLine" d={path} />
          <circle className="civscoreGlobalDot" cx={x(latest.year)} cy={y(latest.energyIndex)} r={4} />
          <text className="civscoreGlobalLabel" x={x(latest.year) + 7} y={y(latest.energyIndex)} dy="0.32em">
            {latest.energyIndex.toFixed(2)}
          </text>
          <text className="civscoreGlobalLabel" x={x(first.year)} y={y(first.energyIndex) - 8}>
            {first.energyIndex.toFixed(2)}
          </text>

          {point && (
            <g className="civscoreGlobalCrosshair" aria-hidden="true">
              <line x1={x(point.year)} x2={x(point.year)} y1={PAD.top} y2={HEIGHT - PAD.bottom} />
              <circle cx={x(point.year)} cy={y(point.energyIndex)} r={4} />
            </g>
          )}
        </svg>
        {point && (
          <div
            className="civscoreGlobalTooltip"
            role="status"
            style={{ left: `${(x(point.year) / WIDTH) * 100}%` }}
          >
            <strong>{point.year}</strong>
            <span>K_E {formatK(point.energyIndex)}</span>
            <span>{formatTWh(point.primaryEnergyTWh)} TWh</span>
          </div>
        )}
      </div>

      <dl className="civscoreGlobalUnavailable">
        <div className="civscoreGlobalAverage">
          <dt>Country average K_E</dt>
          <dd>
            {formatK(countryAverage.mean)}
            <small>
              Mean of {countryAverage.countries} country scores ({countryAverage.years.join("/")}).
              Each country counts once, so this is not the global score.
            </small>
          </dd>
        </div>
        <div><dt>Global Kowalski M</dt><dd>Unavailable</dd></div>
        <div><dt>Asymmetry</dt><dd>Unavailable</dd></div>
      </dl>

      <p className="civscoreGlobalSource">
        World primary energy, {first.year}–{latest.year}. Source: Our World in Data
        (Energy Institute, EIA), {ENERGY_SOURCE.license}. No combined CV score is calculated.
      </p>

      {liveFeed && (
        <div className="civscoreLiveIndicators">
          <span className="civscoreEyebrow">
            Real-time connectors ({liveFeed.summary.live} live · separate K &amp; M)
          </span>
          <ul>
            {liveFeed.connectors
              .filter((item) => item.status === "LIVE" && item.record?.observation.value !== null)
              .map((item) => {
                const rec = item.record!;
                return (
                  <li key={item.id}>
                    <strong>{item.id}</strong> ({rec.classification.measurement_system === "KOWALSKI_M" ? "M · Human" : rec.classification.measurement_system === "KARDASHEV_K" ? "K · Infra" : "I · Interaction"}):{" "}
                    {rec.observation.value!.toLocaleString("en-GB", { maximumFractionDigits: 2 })}{" "}
                    {rec.observation.unit} · {rec.observation.period}
                  </li>
                );
              })}
          </ul>
        </div>
      )}

      <details className="civscoreGlobalTable">
        <summary>Data table</summary>
        <table>
          <thead>
            <tr><th scope="col">Year</th><th scope="col">TWh</th><th scope="col">K_E</th></tr>
          </thead>
          <tbody>
            {[...series].reverse().map((p) => (
              <tr key={p.year}>
                <th scope="row">{p.year}</th>
                <td>{formatTWh(p.primaryEnergyTWh)}</td>
                <td>{formatK(p.energyIndex)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </aside>
  );
}
