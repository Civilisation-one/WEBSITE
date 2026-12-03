"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Globe from "react-globe.gl";
import type { GlobeMethods } from "react-globe.gl";
import type { CivScoreNode } from "@/lib/civscore/types";
import { GlobeLoadingState, NodeInformation } from "./CivScoreStates";

interface CivScorePoint extends CivScoreNode {
  lat: number;
  lng: number;
  label: string;
  color: string;
  radius: number;
}

interface CivScoreGlobeProps {
  nodes: CivScoreNode[];
  onOpenEditor?: () => void;
}

const MIN_ALTITUDE = 0.75;
const MAX_ALTITUDE = 4;

export default function CivScoreGlobe({ nodes, onOpenEditor }: CivScoreGlobeProps) {
  const globeRef = useRef<GlobeMethods | undefined>(undefined);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [dimensions, setDimensions] = useState({ width: 700, height: 700 });
  const [ready, setReady] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Derive the selected node from the current list so it stays in sync when
  // `nodes` changes (and clears if the node disappears) without an effect.
  const selectedNode = useMemo<CivScoreNode | null>(
    () =>
      selectedId === null
        ? null
        : (nodes.find((node) => node.id === selectedId) ?? null),
    [nodes, selectedId],
  );
  const [rotationEnabled, setRotationEnabled] = useState(
    () =>
      typeof window === "undefined" ||
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const updateDimensions = () => {
      setDimensions({
        width: Math.max(280, host.clientWidth),
        height: Math.max(360, host.clientHeight),
      });
    };

    updateDimensions();
    const observer = new ResizeObserver(updateDimensions);
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const controls = globeRef.current?.controls();
    if (!controls) return;

    controls.autoRotate = rotationEnabled;
    controls.autoRotateSpeed = 0.35;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;

    return () => {
      controls.autoRotate = false;
    };
  }, [rotationEnabled, ready]);

  useEffect(() => {
    const globe = globeRef.current;
    globe?.resumeAnimation();
    return () => {
      globe?.pauseAnimation();
    };
  }, []);

  useEffect(() => {
    if (!selectedNode) return;

    globeRef.current?.pointOfView(
      {
        lat: selectedNode.latitude,
        lng: selectedNode.longitude,
        altitude: 1.65,
      },
      800,
    );
  }, [selectedNode]);

  const points = useMemo<CivScorePoint[]>(
    () =>
      nodes.map((node) => {
        const selected = selectedNode?.id === node.id;
        const hovered = hoveredId === node.id;

        return {
          ...node,
          lat: node.latitude,
          lng: node.longitude,
          label:
            node.name +
            (node.nodeName ? " — " + node.nodeName : "") +
            (node.iso2 ? " (" + node.iso2 + ")" : ""),
          color: selected ? "#ffd166" : hovered ? "#ffffff" : "#42d9ff",
          radius: selected ? 0.5 : hovered ? 0.38 : 0.24,
        };
      }),
    [hoveredId, nodes, selectedNode],
  );

  const selectedPoints = useMemo(
    () => points.filter((point) => point.id === selectedNode?.id),
    [points, selectedNode],
  );

  const selectPoint = useCallback(
    (point: object) => {
      const selected = point as CivScorePoint;
      if (nodes.some((candidate) => candidate.id === selected.id)) {
        setSelectedId(selected.id);
      }
    },
    [nodes],
  );

  const adjustZoom = useCallback((factor: number) => {
    const globe = globeRef.current;
    if (!globe) return;

    const view = globe.pointOfView();
    const altitude = Math.min(
      MAX_ALTITUDE,
      Math.max(MIN_ALTITUDE, (view.altitude ?? 2.2) * factor),
    );
    globe.pointOfView({ ...view, altitude }, 280);
  }, []);

  return (
    <div className="civscoreGlobe" ref={hostRef}>
      <div
        className="civscoreCanvas"
        role="img"
        aria-label={"Interactive Earth showing " + points.length + " CivScore node locations"}
      >
        <Globe
          ref={globeRef}
          width={dimensions.width}
          height={dimensions.height}
          globeImageUrl="/earth-blue-marble.webp"
          bumpImageUrl="/earth-topology.webp"
          backgroundColor="rgba(0,0,0,0)"
          pointsData={points}
          pointLat="lat"
          pointLng="lng"
          pointLabel="label"
          pointColor="color"
          pointAltitude={0}
          pointRadius="radius"
          pointResolution={12}
          pointsMerge={false}
          ringsData={selectedPoints}
          ringLat="lat"
          ringLng="lng"
          ringColor={() => "#ffd166"}
          ringMaxRadius={3}
          ringPropagationSpeed={2}
          ringRepeatPeriod={850}
          onPointClick={selectPoint}
          onPointHover={(point) =>
            setHoveredId(point ? (point as CivScorePoint).id : null)
          }
          onGlobeReady={() => setReady(true)}
          animateIn
        />
      </div>

      {!ready && (
        <div className="civscoreLoadingOverlay">
          <GlobeLoadingState />
        </div>
      )}

      <label className="civscoreNodePicker">
        <span>Choose a node</span>
        <select
          value={selectedNode?.id ?? ""}
          onChange={(event) => {
            setSelectedId(event.target.value || null);
          }}
        >
          <option value="">Select a location</option>
          {nodes.map((node) => (
            <option key={node.id} value={node.id}>
              {node.name}
              {node.nodeName ? " — " + node.nodeName : ""}
            </option>
          ))}
        </select>
      </label>

      <div className="civscoreGlobeControls" aria-label="Globe controls">
        <button type="button" onClick={() => adjustZoom(0.78)} aria-label="Zoom in">
          +
        </button>
        <button type="button" onClick={() => adjustZoom(1.28)} aria-label="Zoom out">
          −
        </button>
        <button
          className="civscoreRotationButton"
          type="button"
          aria-pressed={!rotationEnabled}
          onClick={() => setRotationEnabled((enabled) => !enabled)}
        >
          {rotationEnabled ? "Pause" : "Rotate"}
        </button>
        {onOpenEditor && (
          <button
            className="civscoreRotationButton"
            type="button"
            onClick={onOpenEditor}
          >
            Edit nodes
          </button>
        )}
      </div>

      {selectedNode && <NodeInformation node={selectedNode} />}

      <span className="civscoreNodeCount" aria-hidden="true">
        {points.length} mapped nodes
      </span>
    </div>
  );
}
