"use client";

import { useEffect, useState } from "react";
import {
  calculateAsymmetryFromResults,
  calculateKowalski,
  KKF_VERSION,
} from "@/lib/kkf";
import {
  calculateCountryEnergyK,
  ENERGY_SOURCE,
  getCountryEnergyRecord,
} from "@/lib/civscore/energy";
import type { CountryLiveCivScorePayload } from "@/lib/connectors/country-live";

const kowalski = calculateKowalski(null);

function Metric({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="civscoreMetric">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  );
}

/**
 * Country nodes are institutional/geographic records, not individual humans.
 * Infrastructure (K_E) and human indicators (M) remain strictly separated:
 * live connectors update K_E infrastructure energy and surface human
 * evidence indicators without fabricating a composite M or asymmetry score.
 */
export default function CountryMeasurementPanel({
  countryName,
  iso2,
}: {
  countryName: string;
  iso2: string | null;
}) {
  const [live, setLive] = useState<CountryLiveCivScorePayload | null>(null);

  useEffect(() => {
    if (!iso2) return;
    let active = true;
    fetch(`/api/civscore/live?country=${encodeURIComponent(iso2)}`, { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<CountryLiveCivScorePayload>) : null))
      .then((data) => {
        if (active && data && data.iso2 === iso2.toUpperCase()) {
          setLive(data);
        }
      })
      .catch(() => {
        // Keep snapshot values if live connector request fails.
      });
    return () => {
      active = false;
    };
  }, [iso2]);

  const activeLive = live && iso2 && live.iso2 === iso2.toUpperCase() ? live : null;
  const energyRecord = getCountryEnergyRecord(iso2);
  const snapshotKardashev = calculateCountryEnergyK(iso2);
  const asymmetry = calculateAsymmetryFromResults(snapshotKardashev, kowalski);

  const energyIndex =
    activeLive?.infrastructure.energyIndex ?? snapshotKardashev.energyIndex;
  const controlledPowerWatts =
    activeLive?.infrastructure.controlledPowerWatts ?? snapshotKardashev.controlledPowerWatts;
  const energyTWh = activeLive?.infrastructure.energyTWh ?? energyRecord?.primaryEnergyTWh ?? null;
  const energyYear = activeLive?.infrastructure.year ?? energyRecord?.year ?? null;
  const averageGigawatts =
    controlledPowerWatts === null ? null : controlledPowerWatts / 1e9;
  const isLiveInfra = activeLive?.infrastructure.source === "LIVE_API";

  return (
    <section
      className="civscoreMeasurement"
      aria-label={`${KKF_VERSION} measurements for ${countryName}`}
    >
      <div className="civscoreMeasurementHeader">
        <span className="civscoreEyebrow">{KKF_VERSION} · Independent measurements</span>
        <span className="civscoreMeasurementStatus">
          {energyIndex === null
            ? "DATA NOT CONNECTED"
            : isLiveInfra
              ? "LIVE DATA · SEPARATE K & M"
              : "ENERGY DATA ONLY"}
        </span>
      </div>
      <div className="civscoreMetricGrid">
        <Metric
          label="Kowalski M · Human"
          value={kowalski.score === null ? "Unavailable" : kowalski.score.toFixed(2)}
          detail="Requires a validated population-cohort method; a country is not itself a human subject."
        />
        <Metric
          label="Kardashev K_E · Energy"
          value={energyIndex === null ? "Unavailable" : energyIndex.toFixed(3)}
          detail={
            energyTWh !== null && energyYear !== null && averageGigawatts !== null
              ? `${energyTWh.toLocaleString("en-GB", { maximumFractionDigits: 0 })} TWh primary energy in ${energyYear} (≈ ${averageGigawatts.toLocaleString("en-GB", { maximumFractionDigits: 1 })} GW average). Source: ${isLiveInfra ? "Our World in Data (live)" : `Our World in Data, ${ENERGY_SOURCE.license}`}. Infrastructure only; AI and computing domains are not yet assessed.`
              : "No sourced national energy-use figure is available for this node."
          }
        />
        <Metric
          label="Asymmetry"
          value={asymmetry.value === null ? "Unavailable" : asymmetry.value.toFixed(3)}
          detail="Requires calibrated comparable indices; energy K alone cannot be compared directly with M."
        />
      </div>
      {activeLive && activeLive.humanIndicators.length > 0 && (
        <div className="civscoreLiveIndicators">
          <span className="civscoreEyebrow">Live Human Indicators (M · unverified evidence, separate from K)</span>
          <ul>
            {activeLive.humanIndicators.map((ind) => (
              <li key={`${ind.connectorId}-${ind.label}`}>
                <strong>{ind.label}</strong> ({ind.connectorId}):{" "}
                {ind.value.toLocaleString("en-GB", { maximumFractionDigits: 2 })} {ind.unit} · {ind.period}
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="civscoreMeasurementNote">
        Human capability and technological capability remain separate. No country score,
        global average or ranking is inferred from missing data.
      </p>
    </section>
  );
}
