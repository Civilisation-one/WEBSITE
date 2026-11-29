import {
  calculateAsymmetry,
  calculateKardashev,
  calculateKowalski,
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

/**
 * Country nodes are institutional/geographic records, not individual humans.
 * Until validated country-level cohort and technology datasets are connected,
 * the KKF engine deliberately returns unavailable rather than fabricated scores.
 */
export default function CountryMeasurementPanel() {
  return (
    <section className="civscoreMeasurement" aria-label="Independent country measurements">
      <div className="civscoreMeasurementHeader">
        <span className="civscoreEyebrow">KKF-002 · Independent measurements</span>
        <span className="civscoreMeasurementStatus">DATA NOT CONNECTED</span>
      </div>
      <div className="civscoreMetricGrid">
        <Metric
          label="Kowalski M · Human"
          value={kowalski.score === null ? "Unavailable" : kowalski.score.toFixed(2)}
          detail="Requires a validated population-cohort method; a country is not itself a human subject."
        />
        <Metric
          label="Kardashev K · Technology"
          value={kardashev.energyIndex === null ? "Unavailable" : kardashev.energyIndex.toFixed(3)}
          detail="Requires sourced measurements of actual controlled energy and separately assessed technology domains."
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
