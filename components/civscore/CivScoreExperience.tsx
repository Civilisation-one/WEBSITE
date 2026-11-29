"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import rawNodes from "@/data/civscore-nodes.json";
import { normaliseCivScoreNodes } from "@/lib/civscore/nodes";
import CountryNodeEditor from "./CountryNodeEditor";
import { GlobeEmptyState, GlobeLoadingState } from "./CivScoreStates";

const CivScoreGlobe = dynamic(() => import("./CivScoreGlobe"), {
  ssr: false,
  loading: () => <GlobeLoadingState />,
});

const initialNodes = normaliseCivScoreNodes(rawNodes);

export default function CivScoreExperience() {
  const [nodes, setNodes] = useState(initialNodes);
  if (nodes.length === 0) return <GlobeEmptyState />;

  return (
    <div className="civscoreWorkspace">
      <CountryNodeEditor nodes={nodes} onChange={setNodes} />
      <CivScoreGlobe nodes={nodes} />
    </div>
  );
}
