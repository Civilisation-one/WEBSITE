import type { Metadata } from "next";
import ApiKeysRouter from "@/components/ApiKeysRouter";

export const metadata: Metadata = {
  title: "Provider Routing · Multi-Agent Router",
  description:
    "Secure provider configuration and bounded multi-agent orchestration for Civilisation.One.",
};

export default function ApiKeysPage() {
  return <ApiKeysRouter />;
}
