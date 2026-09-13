"use client";

import dynamic from "next/dynamic";
import rawNodes from "@/data/civscore-nodes.json";
import { normaliseCivScoreNodes } from "@/lib/civscore/nodes";
import { GlobeEmptyState, GlobeLoadingState } from "./CivScoreStates";

// Lean projection of CVscore's country seed CSV joined to the Country Nodes KML folder.
const CivScoreGlobe = dynamic(() => import("./CivScoreGlobe"), {
  ssr: false,
  loading: () => <GlobeLoadingState />,
});

const nodes = normaliseCivScoreNodes(rawNodes);

export default function CivScoreExperience() {
  if (nodes.length === 0) return <GlobeEmptyState />;

  return <CivScoreGlobe nodes={nodes} />;
}
