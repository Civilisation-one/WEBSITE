import type { CivScoreNode } from "@/lib/civscore/types";
import CountryMeasurementPanel from "./CountryMeasurementPanel";

export function GlobeLoadingState() {
  return (
    <div className="civscoreState" role="status" aria-live="polite">
      <span className="civscoreSpinner" aria-hidden="true" />
      <strong>Initializing CivScore globe</strong>
      <span>Loading the interactive Earth and node locations…</span>
    </div>
  );
}

export function GlobeEmptyState() {
  return (
    <div className="civscoreState" role="status">
      <strong>No valid CivScore nodes are available.</strong>
      <span>Node records require unique identifiers and valid coordinates.</span>
    </div>
  );
}

export function NodeInformation({ node }: { node: CivScoreNode }) {
  return (
    <aside className="civscoreNodeInfo" aria-live="polite" aria-label="Selected CivScore node">
      <span className="civscoreEyebrow">Selected country node</span>
      <strong>{node.name}</strong>
      <dl>
        {node.nodeName && (
          <div>
            <dt>Capital</dt>
            <dd>{node.nodeName}</dd>
          </div>
        )}
        <div>
          <dt>Identifier</dt>
          <dd>{node.id}</dd>
        </div>
        <div>
          <dt>Node type</dt>
          <dd>{node.nodeType}</dd>
        </div>
        <div>
          <dt>Node status</dt>
          <dd>{node.status ?? "Unverified"}</dd>
        </div>
        <div>
          <dt>Legacy CV score</dt>
          <dd>{node.score === null ? "Not yet scored" : node.score.toLocaleString()}</dd>
        </div>
      </dl>
      <CountryMeasurementPanel countryName={node.name} iso2={node.iso2} />
    </aside>
  );
}
