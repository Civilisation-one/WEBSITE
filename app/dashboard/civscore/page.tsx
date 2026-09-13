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
        <h1 className="visuallyHidden" id="civscore-title">
          CivScore interactive globe
        </h1>
        <p className="visuallyHidden" id="civscore-description">
          Drag to rotate the Earth, use the controls to zoom, and select a
          location to inspect its available CivScore node information.
        </p>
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
