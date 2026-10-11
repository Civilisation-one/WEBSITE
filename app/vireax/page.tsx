import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import VireaxWorkspace from "@/components/VireaxWorkspace";

export const metadata: Metadata = {
  title: "VIREÁX Agent",
  description: "An authenticated advisory pilot for structured reasoning review, consent-based observations, and human decisions.",
};
export default function VireaxPage() {
  return (
    <div className="siteFrame">
      <SiteHeader />
      <main className="mirrorMePage">
        <header className="mirrorMePageHeader">
          <p className="eyebrow">Civilisation.One · Reasoning and collective intelligence pilot</p>
          <h1>VIREÁX</h1>
          <p>Reflect claims faithfully, challenge them independently, inspect supplied evidence, and record human decisions. This advisory prototype does not execute actions or claim independent scientific verification.</p>
        </header>
        <VireaxWorkspace />
      </main>
      <footer className="siteFooter"><span>© 2026 Civilisation.One</span><span>Consented observations · Advisory only</span></footer>
    </div>
  );
}
