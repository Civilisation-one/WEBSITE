import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { KKF_VERSION, KOWALSKI_DOMAINS, PARAMETERS, TECHNOLOGY_DOMAINS } from "@/lib/kkf";

export const metadata: Metadata = {
  title: "Kowalski–Kardashev Framework | CivScore",
  description: "Independent measurement of living human wisdom and non-living technological capability.",
};

const panels = [
  {
    key: "M",
    title: "Kowalski Scale",
    subtitle: "Living human measurement",
    text: "Cognition, reasoning, metacognition, evidence discernment, judgement, learning, ethical reasoning and collective human coordination.",
    domains: KOWALSKI_DOMAINS,
  },
  {
    key: "K",
    title: "Kardashev Technological Profile",
    subtitle: "Non-living technology and infrastructure",
    text: "Energy harnessing, artificial intelligence, computing, robotics, infrastructure, automation and technological resilience.",
    domains: TECHNOLOGY_DOMAINS,
  },
];

const scaleAxes = [
  { key: "K", name: "Kardashev", range: "0.0 – 6.66", measures: "Energy harnessing & control", regime: "Infrastructure", concern: "Technological power" },
  { key: "M", name: "Kowalski", range: "0.0 – 6.66", measures: "Information integration & wisdom", regime: "Scientific", concern: "Collective understanding" },
  { key: "CV", name: "Civilisation Score", range: "0.0 – 6.66", measures: "Civilisation score summary", regime: "Mathematical", concern: "Collective summary" },
];

const range = (min: number, max: number, digits: number) =>
  `${min.toFixed(digits)} – ${max.toFixed(digits)}`;

const kardashevBands = PARAMETERS.kardashev.bands.map((band) => ({ range: range(band.min, band.max, 1), label: band.label }));
const kowalskiBands = PARAMETERS.kowalski.bands.map((band) => ({ range: range(band.min, band.max, 2), label: band.label }));
const theoreticalBands = PARAMETERS.theoretical.bands.map((band) => ({ range: range(band.min, band.max, 2), label: band.label }));
const componentScores = PARAMETERS.cvComponents.scores.map((score) => ({ name: score.id, range: range(score.min, score.max, 2) }));

export default function KowalskiKardashevPage() {
  return (
    <div className="siteFrame">
      <SiteHeader />
      <main className="kkfPage">
        <header className="kkfHeader">
          <p className="eyebrow">CivScore · {KKF_VERSION}</p>
          <h1>Power and wisdom.<br /><span>Measured separately.</span></h1>
          <p>
            The Kowalski Scale measures living human cognition and wisdom.
            The Kardashev Technological Profile measures non-living technology,
            including AI, energy and infrastructure. Their interactions are
            observable; their identities and scores remain separate.
          </p>
          <div className="kkfStatus" role="status">
            <strong>Specification available</strong>
            <span>Verified civilisation measurements are not yet connected. No live score is being claimed.</span>
          </div>
        </header>

        <section className="kkfAxisGrid" aria-label="Independent measurement systems">
          {panels.map((panel) => (
            <article className={panel.key === "M" ? "kkfAxis kkfLiving" : "kkfAxis kkfTechnology"} key={panel.key}>
              <div className="kkfAxisTop">
                <span className="kkfAxisLetter">{panel.key}</span>
                <span className="kkfAxisStatus">INDEPENDENT AXIS</span>
              </div>
              <h2>{panel.title}</h2>
              <p className="kkfSubtitle">{panel.subtitle}</p>
              <p>{panel.text}</p>
              <ul>
                {panel.domains.map((domain) => <li key={domain}>{domain.replaceAll("_", " ").toLowerCase()}</li>)}
              </ul>
            </article>
          ))}
        </section>

        <section className="kkfInteraction">
          <p className="eyebrow">Separate interaction layer</p>
          <h2>Influence without identity merger</h2>
          <p>
            Humans create, operate, govern and depend on technology. Technology
            can assist, influence or expose living systems to risk. These effects
            are stored as separately evidenced relationships, not folded into
            either entity’s identity or score.
          </p>
          <div className="kkfEquation">
            <span>Living state H</span><b>↔</b><span>Interaction records I</span><b>↔</b><span>Technology state T</span>
          </div>
          <p className="kkfInvariant">H ≠ T · M ≠ K · Interaction ≠ merger</p>
        </section>

        <section className="kkfOutputs">
          <p className="eyebrow">Published outputs</p>
          <div><strong>K</strong><span>Technological profile, with classical energy index reported separately.</span></div>
          <div><strong>M</strong><span>Human informational maturity, only when domain coverage is complete.</span></div>
          <div><strong>A</strong><span>Normalized asymmetry, unavailable until both comparable calibrated indices exist.</span></div>
        </section>

        <section className="kkfScale" aria-labelledby="kkf-scale-title">
          <p className="eyebrow">Score scale</p>
          <h2 id="kkf-scale-title">The two-axis Civilisation Score</h2>
          <p>
            The Kardashev Scale measures how much energy a civilisation can harness.
            The Kowalski Score measures how effectively it can understand, integrate
            and apply information. Together they give a dual assessment of power and
            wisdom — the Kowalski Score is the Kardashev Scale’s complement, not its
            replacement. A single energy axis cannot show the Asymmetry Gap: when
            power grows faster than wisdom.
          </p>

          <div className="kkfScaleTableWrap">
            <table className="kkfScaleTable">
              <thead>
                <tr><th scope="col">Axis</th><th scope="col">Scale</th><th scope="col">Measures</th><th scope="col">Regime</th><th scope="col">Primary concern</th></tr>
              </thead>
              <tbody>
                {scaleAxes.map((axis) => (
                  <tr key={axis.key}>
                    <th scope="row"><b>{axis.key}</b> {axis.name}</th>
                    <td>{axis.range}</td>
                    <td>{axis.measures}</td>
                    <td>{axis.regime}</td>
                    <td>{axis.concern}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="kkfBandGrid">
            <article className="kkfBands kkfTechnology">
              <h3><b>K</b> Kardashev Index · Energy mastery</h3>
              <ol>
                {kardashevBands.map((band) => <li key={band.range}><span>{band.range}</span>{band.label}</li>)}
              </ol>
              <p className="kkfBandNote">{PARAMETERS.kardashev.referenceEstimate.label}</p>
            </article>
            <article className="kkfBands kkfLiving">
              <h3><b>M</b> Kowalski Score · Informational maturity</h3>
              <ol>
                {kowalskiBands.map((band) => <li key={band.range}><span>{band.range}</span>{band.label}</li>)}
              </ol>
            </article>
            <article className="kkfBands kkfTheoretical">
              <h3><b>KR</b> Theoretical regime · M {PARAMETERS.theoretical.min.toFixed(2)} – {PARAMETERS.theoretical.max.toFixed(2)}</h3>
              <ol>
                {theoreticalBands.map((band) => <li key={band.range}><span>{band.range}</span>{band.label}</li>)}
              </ol>
              <p className="kkfBandNote">Speculative. Excluded from empirical scoring.</p>
            </article>
            <article className="kkfBands">
              <h3><b>CV</b> Civilisation Score components · M 0.00 – {PARAMETERS.kowalski.empiricalMax.toFixed(2)}</h3>
              <ol>
                {componentScores.map((score) => <li key={score.name}><span>{score.range}</span>{score.name}</li>)}
              </ol>
              <p className="kkfBandNote">Defined ranges. Not calculated until component scales are calibrated.</p>
            </article>
          </div>
        </section>

        <section className="kkfMethod">
          <h2>Measurement safeguards</h2>
          <ul>
            <li>Human M assessments accept living human entities only.</li>
            <li>K assessments accept non-living technology and infrastructure only.</li>
            <li>AI performance is not treated as evidence of human wisdom or AI consciousness.</li>
            <li>Unknown, unavailable, conflicting and unassessed data are not scored as neutral.</li>
            <li>Self-submitted evidence is labelled and independently verified; subjects cannot assign or approve their own scores.</li>
            <li>The M 2.01–6.66 theoretical extension is excluded from empirical scoring.</li>
            <li>No combined CV score is calculated by this release.</li>
          </ul>
        </section>

        <footer className="kkfFooter">
          <span>KKF-002 · Draft measurement specification · Empirical calibration pending</span>
          <Link href="/dashboard/civscore">Return to CivScore Globe</Link>
          <Link href="/dashboard/civscore/connectors/statistics">Statistics connectors</Link>
          <a href="/api/kkf" target="_blank" rel="noreferrer">Framework API</a>
        </footer>
      </main>
    </div>
  );
}
