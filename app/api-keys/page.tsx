import type { Metadata } from "next";
import ModulePage from "@/components/ModulePage";

export const metadata: Metadata = { title: "API Keys" };

export default function ApiKeysPage() {
  return (
    <ModulePage
      index="01"
      title="API Keys"
      description="The secure credential boundary for authorised Civilisation.One services and integrations. Keys must never be embedded in client code or stored in browser local storage."
      status="Not configured"
      requirements={[
        "Authenticated identity and explicit authority scopes.",
        "Server-side secret generation, encryption, rotation, and revocation.",
        "One-time secret reveal with masked identifiers thereafter.",
        "Immutable audit records for creation, use, expiry, and revocation.",
      ]}
    />
  );
}
