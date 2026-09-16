import type { Metadata } from "next";
import QidLogin from "@/components/QidLogin";
import SiteHeader from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "QID Registration and Login",
  description: "Passwordless Civilisation.One registration and login with a permanent Quantum Identity.",
};

export default function LoginPage() {
  return (
    <div className="siteFrame">
      <SiteHeader />
      <main><QidLogin /></main>
      <footer className="siteFooter">
        <span>© 2026 Civilisation.One</span>
        <span>Passwordless access · Permanent QID · Policy-controlled authority</span>
      </footer>
    </div>
  );
}
