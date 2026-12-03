"use client";

import { useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import type { CivScoreNode } from "@/lib/civscore/types";
import { normaliseCivScoreNodes } from "@/lib/civscore/nodes";

const DRAFT_KEY = "civscore-country-nodes-draft-v1";

interface Props {
  nodes: CivScoreNode[];
  onChange: (nodes: CivScoreNode[]) => void;
  onClose?: () => void;
}

function validateNodes(nodes: CivScoreNode[]): string | null {
  const ids = new Set<string>();
  for (const node of nodes) {
    const id = node.id.trim().toLowerCase();
    if (!id || !node.name.trim()) return "Every record needs a non-empty identifier and country/entity name.";
    if (ids.has(id)) return `Duplicate node identifier: ${node.id}`;
    ids.add(id);
    if (!Number.isFinite(node.latitude) || node.latitude < -90 || node.latitude > 90) return `Invalid latitude for ${node.name}.`;
    if (!Number.isFinite(node.longitude) || node.longitude < -180 || node.longitude > 180) return `Invalid longitude for ${node.name}.`;
  }
  return null;
}

function toSource(nodes: CivScoreNode[]) {
  return nodes.map((node) => ({
    country_id: node.id,
    country_name: node.name,
    node_name: node.nodeName,
    iso2: node.iso2,
    latitude: node.latitude,
    longitude: node.longitude,
    node_type: node.nodeType,
    status: node.status,
    cv_score: node.score,
  }));
}

export default function CountryNodeEditor({ nodes, onChange, onClose }: Props) {
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(nodes[0]?.id ?? null);
  const [notice, setNotice] = useState("Changes are drafts until exported and reviewed.");
  const fileInput = useRef<HTMLInputElement>(null);
  const selected = nodes.find((node) => node.id === selectedId) ?? null;
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return nodes.filter((node) =>
      !term || [node.name, node.nodeName, node.id, node.iso2]
        .some((value) => value?.toLowerCase().includes(term)),
    );
  }, [nodes, query]);

  function update<K extends keyof CivScoreNode>(key: K, value: CivScoreNode[K]) {
    if (!selected) return;
    if (key === "id" && typeof value === "string") setSelectedId(value);
    onChange(nodes.map((node) => node.id === selected.id ? { ...node, [key]: value } : node));
  }

  function addNode() {
    let index = 1;
    while (nodes.some((node) => node.id === `NEW-${index}`)) index += 1;
    const node: CivScoreNode = {
      id: `NEW-${index}`, name: "New country node", nodeName: null, iso2: null,
      latitude: 0, longitude: 0, nodeType: "Capital node", status: "DRAFT", score: null,
    };
    onChange([...nodes, node]);
    setSelectedId(node.id);
    setQuery("");
    setNotice("New draft node added. Complete its details before export.");
  }

  function removeNode() {
    if (!selected || !window.confirm(`Remove draft node “${selected.name}”?`)) return;
    const next = nodes.filter((node) => node.id !== selected.id);
    onChange(next);
    setSelectedId(next[0]?.id ?? null);
    setNotice("Node removed from the current draft. Export to preserve this change.");
  }

  function saveDraft() {
    const error = validateNodes(nodes);
    if (error) { setNotice(error); return; }
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(toSource(nodes), null, 2));
      setNotice("Draft saved in this browser on this device.");
    } catch {
      setNotice("Could not save the browser draft. Check storage permissions.");
    }
  }

  function restoreDraft() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) { setNotice("No saved browser draft was found."); return; }
      const parsed: unknown = JSON.parse(raw);
      const restored = normaliseCivScoreNodes(parsed);
      if (!Array.isArray(parsed) || restored.length !== parsed.length) {
        setNotice("Draft rejected: one or more records have invalid IDs or coordinates.");
        return;
      }
      const validationError = validateNodes(restored);
      if (validationError) { setNotice(validationError); return; }
      onChange(restored);
      setSelectedId(restored[0]?.id ?? null);
      setNotice(`Restored ${restored.length} nodes from this browser.`);
    } catch {
      setNotice("Saved draft is unreadable or invalid.");
    }
  }

  function exportJson() {
    const error = validateNodes(nodes);
    if (error) { setNotice(error); return; }
    const blob = new Blob([JSON.stringify(toSource(nodes), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "civscore-country-nodes.json";
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice("JSON export generated. Review it before replacing the repository dataset.");
  }

  async function importJson(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const imported = normaliseCivScoreNodes(parsed);
      if (!Array.isArray(parsed) || imported.length !== parsed.length) {
        setNotice("Import rejected: every record must have a unique ID and valid latitude/longitude.");
        return;
      }
      const ids = new Set(imported.map((node) => node.id.toLowerCase()));
      if (ids.size !== imported.length) { setNotice("Import rejected: duplicate node identifiers."); return; }
      const validationError = validateNodes(imported);
      if (validationError) { setNotice(validationError); return; }
      onChange(imported);
      setSelectedId(imported[0]?.id ?? null);
      setNotice(`Imported ${imported.length} valid node records into the draft.`);
    } catch {
      setNotice("Import failed: choose a valid JSON node array.");
    } finally {
      event.target.value = "";
    }
  }

  return (
    <section className="civscoreEditor" aria-labelledby="civscore-editor-title">
      <div className="civscoreEditorHeading">
        <div>
          <span className="civscoreEyebrow">COUNTRY DATA · EDIT MODE</span>
          <h2 id="civscore-editor-title">Country node manager</h2>
          <p>Edit geographic and institutional node records. Measurement scores are not edited here.</p>
        </div>
        <div className="civscoreEditorHeadingRight">
          <span className="civscoreDraftTag">LOCAL DRAFT WORKSPACE</span>
          {onClose && (
            <button
              type="button"
              className="civscoreEditorClose"
              onClick={onClose}
              aria-label="Close country node manager"
            >
              Close
            </button>
          )}
        </div>
      </div>
      <div className="civscoreEditorToolbar">
        <label className="civscoreSearch">
          <span>Find a country or node</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, capital or ISO code…" />
        </label>
        <div className="civscoreEditorActions">
          <button type="button" onClick={addNode}>＋ Add node</button>
          <button type="button" onClick={() => fileInput.current?.click()}>Import JSON</button>
          <button type="button" onClick={saveDraft}>Save draft</button>
          <button type="button" onClick={restoreDraft}>Restore draft</button>
          <button type="button" className="civscorePrimaryAction" onClick={exportJson}>Export JSON</button>
          <input ref={fileInput} type="file" accept="application/json,.json" onChange={importJson} hidden />
        </div>
      </div>
      <div className="civscoreEditorLayout">
        <div className="civscoreNodeList" aria-label="Country node records">
          <div className="civscoreListMeta">{filtered.length} of {nodes.length} nodes</div>
          {filtered.map((node) => (
            <button type="button" key={node.id} className={selectedId === node.id ? "civscoreNodeRow isSelected" : "civscoreNodeRow"} onClick={() => setSelectedId(node.id)}>
              <span><strong>{node.name}</strong><small>{node.nodeName ?? "Capital not set"} · {node.iso2 ?? node.id}</small></span>
              <span aria-hidden="true">›</span>
            </button>
          ))}
          {filtered.length === 0 && <p className="civscoreNoMatches">No matching country nodes.</p>}
        </div>
        <div className="civscoreNodeForm">
          {selected ? (
            <>
              <div className="civscoreFormTop"><div><span className="civscoreEyebrow">SELECTED RECORD</span><h3>{selected.name}</h3></div><button type="button" className="civscoreDangerAction" onClick={removeNode}>Remove</button></div>
              <div className="civscoreFormGrid">
                <label>Node identifier<input value={selected.id} onChange={(event) => update("id", event.target.value.trim().toUpperCase())} /></label>
                <label>Country / entity name<input value={selected.name} onChange={(event) => update("name", event.target.value)} /></label>
                <label>Capital / node name<input value={selected.nodeName ?? ""} onChange={(event) => update("nodeName", event.target.value || null)} /></label>
                <label>ISO-2 code<input maxLength={2} value={selected.iso2 ?? ""} onChange={(event) => update("iso2", event.target.value.toUpperCase() || null)} /></label>
                <label>Node type<select value={selected.nodeType} onChange={(event) => update("nodeType", event.target.value)}><option>Capital node</option><option>Country node</option><option>Regional node</option><option>Institutional node</option><option>Infrastructure node</option><option>Other</option></select></label>
                <label>Record status<select value={selected.status ?? "DRAFT"} onChange={(event) => update("status", event.target.value)}><option value="DRAFT">Draft</option><option value="UN_MEMBER_STATE">UN member state</option><option value="OBSERVER">Observer</option><option value="PROPOSED">Proposed</option><option value="INACTIVE">Inactive</option><option value="UNVERIFIED">Unverified</option></select></label>
                <label>Latitude<input type="number" min="-90" max="90" step="any" value={selected.latitude} onChange={(event) => update("latitude", Number(event.target.value))} /></label>
                <label>Longitude<input type="number" min="-180" max="180" step="any" value={selected.longitude} onChange={(event) => update("longitude", Number(event.target.value))} /></label>
              </div>
              <p className="civscoreFormHint">Coordinates must be latitude −90 to 90 and longitude −180 to 180. Use unique identifiers. Existing legacy CV values are preserved but not edited here.</p>
            </>
          ) : <p className="civscoreNoMatches">Select a record or add a new node to begin.</p>}
        </div>
      </div>
      <p className="civscoreEditorNotice" role="status" aria-live="polite">{notice}</p>
      <p className="civscoreEditorFootnote">Saving stores a browser-local draft only. Export produces JSON; it does not update GitHub, the production dataset or a shared database.</p>
    </section>
  );
}
