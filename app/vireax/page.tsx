import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import VireaxWorkspace from "@/components/VireaxWorkspace";

export const metadata: Metadata = {
  title: "VIREÁX Agent",
  description: "A consent-based collective observation and human review workspace.",
};
export default function VireaxPage() {
  return (
    <div className="siteFrame">
      <SiteHeader />
      <main className="mirrorMePage">
        <header className="mirrorMePageHeader">
          <p className="eyebrow">Civilisation.One · Collective intelligence pilot</p>
          <h1>VIREÁX</h1>
          <p>The Crystalline Collective Intelligence. Connect observations across sectors, inspect their provenance, and record human decisions. This prototype does not execute actions.</p>
        </header>
        <VireaxWorkspace />
      </main>
      <footer className="siteFooter"><span>© 2026 Civilisation.One</span><span>Consented observations · Advisory only</span></footer>
    </div>
  );
}
