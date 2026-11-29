import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import StatisticsCatalogue from "@/components/civscore/StatisticsCatalogue";
import {
  CATALOGUE_ID,
  CATALOGUE_VERSION,
  connectorsFor,
  STATISTICS_CONNECTORS,
} from "@/lib/connectors/statistics";

export const metadata: Metadata = {
  title: "Statistics Connectors | CivScore",
  description: "Proposed source registry for independently verifiable CivScore statistics.",
};

export default function StatisticsConnectorsPage() {
  const counts = [
    { key: "M", label: "Kowalski · human and living", value: connectorsFor("KOWALSKI_M").length },
    { key: "K", label: "Kardashev · technology and infrastructure", value: connectorsFor("KARDASHEV_K").length },
    { key: "I", label: "Interaction · human–technology effects", value: connectorsFor("INTERACTION").length },
    {
      key: "✓",
      label: "Connected so far",
      value: STATISTICS_CONNECTORS.filter((item) => item.integration !== "NOT_CONNECTED").length,
    },
  ];

  return (
    <div className="siteFrame">
      <SiteHeader />
      <main className="kkfPage">
        <header className="kkfHeader">
          <p className="eyebrow">{CATALOGUE_ID} · Proposed source registry · Version {CATALOGUE_VERSION}</p>
          <h1>Statistics<br /><span>connectors.</span></h1>
          <p>
            Candidate sources for independently verifiable statistics, organised by the three
            measurement systems. These are catalogue entries, not verified integrations.
          </p>
        </header>

        <section className="kkfOutputs connectorCounts" aria-label="Catalogue summary">
          {counts.map((count) => (
            <div key={count.key}>
              <strong>{count.value}</strong>
              <span>{count.label}</span>
            </div>
          ))}
        </section>

        <StatisticsCatalogue />

        <footer className="kkfFooter">
          <span>{CATALOGUE_ID} · Connectors collect statistics; the measurement engine interprets them.</span>
          <Link href="/dashboard/civscore/framework">Kowalski–Kardashev Framework</Link>
          <Link href="/dashboard/civscore">Return to CivScore Globe</Link>
        </footer>
      </main>
    </div>
  );
}
