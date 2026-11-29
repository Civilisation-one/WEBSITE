import type { Metadata } from "next";
import Link from "next/link";
import CivScoreExperience from "@/components/civscore/CivScoreExperience";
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
          <p className="eyebrow">Platform Index · 05</p>
          <h1 id="civscore-title">CivScore</h1>
          <p id="civscore-description">
            Explore capital-node locations. The measurement framework keeps
            living human wisdom separate from non-living technological capability.
          </p>
          <Link className="heroAction" href="/dashboard/civscore/framework">
            Explore Kowalski–Kardashev Framework <span aria-hidden="true">→</span>
          </Link>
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
