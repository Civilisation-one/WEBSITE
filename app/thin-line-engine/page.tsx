import type { Metadata } from "next";
import ModulePage from "@/components/ModulePage";

export const metadata: Metadata = { title: "The Thin Line Engine" };

export default function ThinLineEnginePage() {
  return (
    <ModulePage
      index="03"
      title="The Thin Line Engine"
      description="A research and simulation interface for testable models of distinction, persistence, topology, and constrained dynamics."
      status="Experiment runtime not connected"
      requirements={[
        "Versioned mathematical specifications and declared model domains.",
        "Reproducible experiment configurations with units and boundary conditions.",
        "Validated numerical solvers, baselines, uncertainty, and falsification criteria.",
        "Traceable outputs that separate hypotheses from verified evidence.",
      ]}
    />
  );
}
