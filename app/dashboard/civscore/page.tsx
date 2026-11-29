import type { Metadata } from "next";
import CivScoreExperience from "@/components/civscore/CivScoreExperience";
import GlobalScorePanel from "@/components/civscore/GlobalScorePanel";
import SiteHeader from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "CivScore Globe | Civilisation.One",
  description: "Explore CivScore node locations and the independent Kowalski–Kardashev measurement framework.",
};

export default function CivScorePage() {
  return (
    <div className="siteFrame civscoreFrame">
      <SiteHeader />
      <main className="civscoreMain" aria-labelledby="civscore-title">
        <header className="civscorePageHeader">
          <p className="eyebrow">Platform Index · 04</p>
          <h1 id="civscore-title">CivScore</h1>
          <p id="civscore-description">
            Explore capital-node locations. The measurement framework keeps
            living human wisdom separate from non-living technological capability.
          </p>
        </header>
        <section
          className="civscoreExperience"
          aria-describedby="civscore-description"
        >
          <CivScoreExperience />
        </section>
        <GlobalScorePanel />
      </main>
    </div>
  );
}
