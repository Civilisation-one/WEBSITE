import type { Metadata } from "next";
import ModulePage from "@/components/ModulePage";

export const metadata: Metadata = { title: "MirrorME" };

export default function MirrorMePage() {
  return (
    <ModulePage
      index="04"
      title="MirrorME"
      description="A personal AI workspace designed around user-controlled identity, memory, permissions, and explicit execution authority."
      status="Identity service not connected"
      requirements={[
        "User-controlled identity verification and session security.",
        "Explicit consent for memory creation, retrieval, editing, and deletion.",
        "Separation between model suggestions and authorised actions.",
        "Inspectable provenance, uncertainty, and audit history.",
      ]}
    />
  );
}
