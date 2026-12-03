"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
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
  const [editorOpen, setEditorOpen] = useState(false);

  useEffect(() => {
    if (!editorOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setEditorOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editorOpen]);

  return (
    <>
      {nodes.length > 0 ? (
        <CivScoreGlobe
          nodes={nodes}
          onOpenEditor={() => setEditorOpen(true)}
        />
      ) : (
        <GlobeEmptyState />
      )}
      {editorOpen && (
        <div
          className="civscoreEditorBackdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="civscore-editor-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) setEditorOpen(false);
          }}
        >
          <CountryNodeEditor
            nodes={nodes}
            onChange={setNodes}
            onClose={() => setEditorOpen(false)}
          />
        </div>
      )}
    </>
  );
}
