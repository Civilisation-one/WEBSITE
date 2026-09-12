import type { Metadata } from "next";
import MirrorMeWorkspace from "@/components/MirrorMeWorkspace";
import SiteHeader from "@/components/SiteHeader";

export const metadata: Metadata = { title: "MirrorME" };

export default function MirrorMePage() {
  return <div className="siteFrame"><SiteHeader /><main style={{width:"min(1180px, calc(100% - 40px))",margin:"clamp(48px, 7vw, 96px) auto"}}><header className="moduleIntro" style={{marginBottom:48}}><p className="eyebrow">04 · Personal AI workspace</p><h1>MirrorME</h1><p>User-controlled context, explicit memory consent and goal-focused conversation. Suggestions never become authorised actions automatically.</p></header><MirrorMeWorkspace /></main><footer className="siteFooter"><span>© 2026 Civilisation.One</span><span>Private-by-default prototype · No execution authority</span></footer></div>;
}
