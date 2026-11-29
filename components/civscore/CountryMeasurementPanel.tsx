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
 * Only the energy component K_E of the national energy system is sourced; M,
 * the technology capability domains and asymmetry stay unavailable rather
 * than fabricated.
 */
export default function CountryMeasurementPanel({
  countryName,
  iso2,
}: {
  countryName: string;
  iso2: string | null;
}) {
  const energyRecord = getCountryEnergyRecord(iso2);
  const kardashev = calculateCountryEnergyK(iso2);
  const asymmetry = calculateAsymmetryFromResults(kardashev, kowalski);
  const averageGigawatts =
    kardashev.controlledPowerWatts === null ? null : kardashev.controlledPowerWatts / 1e9;

  return (
    <section
      className="civscoreMeasurement"
      aria-label={`${KKF_VERSION} measurements for ${countryName}`}
    >
      <div className="civscoreMeasurementHeader">
        <span className="civscoreEyebrow">{KKF_VERSION} · Independent measurements</span>
        <span className="civscoreMeasurementStatus">
          {kardashev.energyIndex === null ? "DATA NOT CONNECTED" : "ENERGY DATA ONLY"}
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
          value={kardashev.energyIndex === null ? "Unavailable" : kardashev.energyIndex.toFixed(3)}
          detail={
            energyRecord && averageGigawatts !== null
              ? `${energyRecord.primaryEnergyTWh.toLocaleString("en-GB", { maximumFractionDigits: 0 })} TWh primary energy in ${energyRecord.year} (≈ ${averageGigawatts.toLocaleString("en-GB", { maximumFractionDigits: 1 })} GW average). Source: Our World in Data, ${ENERGY_SOURCE.license}. AI, computing and other technology domains are not yet assessed.`
              : "No sourced national energy-use figure is available for this node."
          }
        />
        <Metric
          label="Asymmetry"
          value={asymmetry.value === null ? "Unavailable" : asymmetry.value.toFixed(3)}
          detail="Requires calibrated comparable indices; energy K alone cannot be compared directly with M."
        />
      </div>
      <p className="civscoreMeasurementNote">
        Human capability and technological capability remain separate. No country score,
        global average or ranking is inferred from missing data.
      </p>
    </section>
  );
}
