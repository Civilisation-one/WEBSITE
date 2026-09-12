import type { Metadata } from "next";
import MirrorMeWorkspace from "@/components/MirrorMeWorkspace";
import SiteHeader from "@/components/SiteHeader";
import styles from "@/components/MirrorMeWorkspace.module.css";

export const metadata: Metadata = {
  title: "MirrorME",
  description:
    "Consent-based goal memory, bounded model routing, and auditable responses.",
};

export default function MirrorMePage() {
  return (
    <div className="siteFrame">
      <SiteHeader />
      <main className={styles.page}>
        <header className={styles.pageHeader}>
          <p className="eyebrow">04 · Personal AI workspace</p>
          <h1>MirrorME</h1>
          <p>
            Local session → consented onboarding → stored goal memory → bounded
            router request → auditable response.
          </p>
        </header>
        <MirrorMeWorkspace />
      </main>
      <footer className="siteFooter">
        <span>© 2026 Civilisation.One</span>
        <span>Private-by-default prototype · No execution authority</span>
      </footer>
    </div>
  );
}
