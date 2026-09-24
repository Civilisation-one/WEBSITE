import type { Metadata } from "next";
import MirrorMeWorkspace from "@/components/MirrorMeWorkspace";
import SiteHeader from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "MirrorME",
  description:
    "A consent-based personal goal workspace with bounded routing and auditable responses.",
};

export default function MirrorMePage() {
  return (
    <div className="siteFrame">
      <SiteHeader />
      <main>
        <div className="mirrorMePage">
          <header className="mirrorMePageHeader">
            <p className="eyebrow">04 · Personal AI workspace</p>
            <h1>MirrorME</h1>
            <p>
              Session → consented onboarding → stored goal memory → bounded
              router request → auditable response.
            </p>
          </header>
          <MirrorMeWorkspace />
        </div>
      </main>
      <footer className="siteFooter">
        <span>© 2026 Civilisation.One</span>
        <span>Consent-based memory · Advisory only · Auditable responses</span>
      </footer>
    </div>
  );
}
