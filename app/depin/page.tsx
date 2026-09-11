import type { Metadata } from "next";
import ModulePage from "@/components/ModulePage";

export const metadata: Metadata = { title: "DePIN" };

export default function DepinPage() {
  return (
    <ModulePage
      index="02"
      title="DePIN"
      description="The distributed physical infrastructure coordination layer for verified compute, sensing, storage, and network resources."
      status="Node registry not connected"
      requirements={[
        "A canonical node identity and capability registry.",
        "Signed telemetry with timestamps, provenance, and replay protection.",
        "Measured availability and capacity instead of self-reported claims.",
        "Human-governed permissions for resource allocation and settlement.",
      ]}
    />
  );
}
