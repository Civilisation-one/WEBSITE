import type { Metadata } from "next";
import CivScoreExperience from "@/components/civscore/CivScoreExperience";
import SiteHeader from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "CivScore Globe | Civilisation.One",
  description: "Explore valid CivScore node locations on an interactive 3D globe.",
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
            Explore capital-node locations. Drag to rotate, zoom, or select a
            node to inspect its available information.
          </p>
        </header>
        <section
          className="civscoreExperience"
          aria-describedby="civscore-description"
        >
          <CivScoreExperience />
        </section>
      </main>
    </div>
  );
}
