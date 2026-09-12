import type { Metadata } from "next";
import MirrorMeLogin from "@/components/MirrorMeLogin";
import SiteHeader from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "MirrorME Login",
  description: "Start a local MirrorME prototype session.",
};

export default function LoginPage() {
  return (
    <div className="siteFrame">
      <SiteHeader />
      <main><MirrorMeLogin /></main>
      <footer className="siteFooter">
        <span>© 2026 Civilisation.One</span>
        <span>Local prototype access · Not production authentication</span>
      </footer>
    </div>
  );
}
