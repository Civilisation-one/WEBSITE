import {
  calculateAsymmetry,
  calculateKardashev,
  calculateKowalski,
  KKF_VERSION,
} from "@/lib/kkf";

const kowalski = calculateKowalski(null);
const kardashev = calculateKardashev(null);
const asymmetry = calculateAsymmetry(null, null);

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

export default function CountryMeasurementPanel({
  countryName,
}: {
  countryName: string;
}) {
  return (
    <section
      className="civscoreMeasurement"
      aria-label={`${KKF_VERSION} measurements for ${countryName}`}
    >
      <div className="civscoreMeasurementHeader">
        <span className="civscoreEyebrow">{KKF_VERSION} · Independent measurements</span>
        <span className="civscoreMeasurementStatus">DATA NOT CONNECTED</span>
      </div>
      <div className="civscoreMetricGrid">
        <Metric
          label="Kowalski M · Human"
          value={kowalski.score === null ? "Unavailable" : kowalski.score.toFixed(2)}
          detail="Needs a validated population-cohort method. A country is not itself a human subject."
        />
        <Metric
          label="Kardashev K · Technology"
          value={
            kardashev.energyIndex === null
              ? "Unavailable"
              : kardashev.energyIndex.toFixed(3)
          }
          detail="Needs sourced measurements of actual controlled energy. Technology domains remain separate."
        />
        <Metric
          label="Asymmetry"
          value={asymmetry.value === null ? "Unavailable" : asymmetry.value.toFixed(3)}
          detail="Needs calibrated comparable indices; energy K alone cannot be compared directly with M."
        />
      </div>
      <p className="civscoreMeasurementNote">
        These country nodes provide geographic context only. No country score,
        global average, or ranking is inferred from missing data.
      </p>
    </section>
  );
}
