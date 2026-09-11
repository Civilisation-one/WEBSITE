import SiteHeader from "@/components/SiteHeader";

type ModulePageProps = {
  index: string;
  title: string;
  description: string;
  status: string;
  requirements: readonly string[];
};

export default function ModulePage({
  index,
  title,
  description,
  status,
  requirements,
}: ModulePageProps) {
  return (
    <div className="siteFrame">
      <SiteHeader />

      <main className="moduleMain">
        <section className="moduleHero">
          <div className="moduleIndex" aria-hidden="true">
            {index}
          </div>
          <div className="moduleIntro">
            <p className="eyebrow">Platform module</p>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
          <div className="moduleStatus">
            <span className="statusDot" aria-hidden="true" />
            <div>
              <small>Prototype status</small>
              <strong>{status}</strong>
            </div>
          </div>
        </section>

        <section className="requirementsPanel" aria-labelledby="requirements-title">
          <header>
            <p className="eyebrow">Connection boundary</p>
            <h2 id="requirements-title">Required before activation</h2>
          </header>
          <ol>
            {requirements.map((requirement, indexValue) => (
              <li key={requirement}>
                <span>{String(indexValue + 1).padStart(2, "0")}</span>
                <p>{requirement}</p>
              </li>
            ))}
          </ol>
          <p className="honestyNote">
            This screen intentionally contains no simulated operational data.
          </p>
        </section>
      </main>

      <footer className="siteFooter">
        <span>© 2026 Civilisation.One</span>
        <span>Prototype · No execution authority</span>
      </footer>
    </div>
  );
}
