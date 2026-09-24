import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import ThinLineKnowledgeGraph from "@/components/ThinLineKnowledgeGraph";

export const metadata: Metadata = { title: "The Thin Line Engine" };

export default function ThinLineEnginePage() {
  return <div className="siteFrame" style={{background:"#000"}}><SiteHeader /><main style={{width:"min(1400px, calc(100% - 40px))",margin:"clamp(48px, 7vw, 96px) auto"}}><header className="moduleIntro" style={{maxWidth:980,marginBottom:58}}><p className="eyebrow">03 · Research prototype</p><h1>The Thin Line Engine</h1><p>A scientific map of distinction, persistence, topology, information and constrained dynamics—clearly separating definitions, known mathematics, hypotheses and unresolved physical claims.</p></header><ThinLineKnowledgeGraph /><p className="honestyNote">No graph connection is empirical evidence by itself. Physical claims require dimensional consistency, reproducible experiments, unique quantitative predictions and performance beyond simpler models.</p></main><footer className="siteFooter"><span>© 2026 Civilisation.One</span><span>Research prototype · No execution authority</span></footer></div>;
}
