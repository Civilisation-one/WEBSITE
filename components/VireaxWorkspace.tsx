"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type { Brief, Decision, Observation, Sector, Visibility } from "@/lib/vireax";
import { parseVireaxReasoningOutputs, type VireaxReasoningOutputs } from "@/lib/vireax-reasoning";
import styles from "./VireaxWorkspace.module.css";

type VisibleObservation = Observation & { mine: boolean };
type Snapshot = { observations: VisibleObservation[]; briefs: Brief[]; decisions: Decision[] };
type ReasoningResult = {
  taskId: string;
  outputs: VireaxReasoningOutputs;
  audit: {
    provider: string;
    model: string;
    verificationStatus: "V0";
    verificationNote: string;
    unresolvedUncertainty: string[];
    stages: Array<{ stage: string; status: string; durationMs: number; outputHash?: string }>;
    authority: "ADVISORY_ONLY";
    executionPerformed: false;
  };
};
type ReasoningProviderStatus = { providerConfigured: boolean; provider: string | null; model: string | null };
const reasoningStages = ["reasoning", "research", "critic", "verification", "synthesis"] as const;
const sectors: Sector[] = ["water", "food", "energy", "education", "environment"];
const empty: Snapshot = { observations: [], briefs: [], decisions: [] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseReasoningResult(value: unknown): ReasoningResult {
  if (!isRecord(value)) {
    throw new Error("The reasoning workflow returned an invalid response.");
  }
  const rawOutputs = value.outputs;
  const rawAudit = value.audit;
  if (typeof value.taskId !== "string" || !isRecord(rawOutputs) || !isRecord(rawAudit)) {
    throw new Error("The reasoning workflow returned an invalid response.");
  }
  const outputs = parseVireaxReasoningOutputs(Object.fromEntries(
    reasoningStages.map((stage) => [stage, JSON.stringify(rawOutputs[stage])]),
  ));
  const audit = rawAudit;
  if (typeof audit.provider !== "string" || typeof audit.model !== "string" ||
      audit.verificationStatus !== "V0" || typeof audit.verificationNote !== "string" ||
      !Array.isArray(audit.unresolvedUncertainty) || !audit.unresolvedUncertainty.every((item) => typeof item === "string") ||
      !Array.isArray(audit.stages) || !audit.stages.every((stage) =>
        isRecord(stage) && typeof stage.stage === "string" && typeof stage.status === "string" &&
        typeof stage.durationMs === "number" &&
        (stage.outputHash === undefined || typeof stage.outputHash === "string")) ||
      audit.authority !== "ADVISORY_ONLY" || audit.executionPerformed !== false) {
    throw new Error("The reasoning workflow returned an invalid audit record.");
  }
  return { taskId: value.taskId, outputs, audit: audit as ReasoningResult["audit"] };
}

export default function VireaxWorkspace() {
  const [data, setData] = useState<Snapshot>(empty);
  const [selected, setSelected] = useState<string[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "login" | "error">("loading");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sector, setSector] = useState<Sector>("water");
  const [metric, setMetric] = useState("");
  const [value, setValue] = useState("");
  const [unit, setUnit] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [visibility, setVisibility] = useState<Visibility>("private");
  const [shareConsent, setShareConsent] = useState(false);
  const [decisionFor, setDecisionFor] = useState<string | null>(null);
  const [rationale, setRationale] = useState("");
  const [reasoningClaim, setReasoningClaim] = useState("");
  const [reasoningEvidence, setReasoningEvidence] = useState("");
  const [reasoningConsent, setReasoningConsent] = useState(false);
  const [reasoningBusy, setReasoningBusy] = useState(false);
  const [reasoningError, setReasoningError] = useState("");
  const [reasoningResult, setReasoningResult] = useState<ReasoningResult | null>(null);
  const [reasoningProvider, setReasoningProvider] = useState<ReasoningProviderStatus | null>(null);

  const load = useCallback(async () => {
    try {
      // The existing endpoint refreshes short-lived auth cookies when possible.
      const auth = await fetch("/api/auth/me", { cache: "no-store" });
      if (!auth.ok) { setState("login"); return; }
      const response = await fetch("/api/vireax", { cache: "no-store" });
      if (response.status === 401) { setState("login"); return; }
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not load VIREÁX.");
      setData(body as Snapshot);
      setState("ready");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load VIREÁX.");
      setState("error");
    }
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);
  useEffect(() => {
    let active = true;
    fetch("/api/vireax/reason", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return;
        const body = await response.json() as ReasoningProviderStatus;
        if (active) setReasoningProvider(body);
      })
      .catch(() => {
        if (active) setReasoningProvider({ providerConfigured: false, provider: null, model: null });
      });
    return () => { active = false; };
  }, []);

  async function send(payload: unknown) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/vireax", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Request failed.");
      await load();
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Request failed.");
      return false;
    } finally { setBusy(false); }
  }

  async function addObservation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await send({
      action: "observe",
      observation: {
        sector, metric, value: Number(value), unit, observedAt: new Date().toISOString(),
        sourceUrl, visibility, shareConsent,
      },
    });
    if (ok) { setMetric(""); setValue(""); setUnit(""); setSourceUrl(""); setShareConsent(false); setVisibility("private"); }
  }
  async function makeBrief() {
    if (await send({ action: "brief", observationIds: selected })) setSelected([]);
  }
  async function decide(briefId: string, decision: Decision["decision"]) {
    if (await send({ action: "decide", briefId, decision, rationale })) {
      setDecisionFor(null);
      setRationale("");
    }
  }
  function toggle(id: string) {
    setSelected((ids) => ids.includes(id) ? ids.filter((item) => item !== id) : ids.length < 8 ? [...ids, id] : ids);
  }
  async function withdraw(id: string) {
    if (await send({ action: "withdraw", observationId: id })) {
      setSelected((items) => items.filter((item) => item !== id));
    }
  }

  async function runReasoning(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reasoningConsent || reasoningBusy) return;
    setReasoningBusy(true);
    setReasoningError("");
    setReasoningResult(null);
    try {
      const response = await fetch("/api/vireax/reason", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          schemaVersion: "c1.vireax.reasoning.request.v1",
          claim: reasoningClaim,
          evidence: reasoningEvidence,
        }),
      });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message = body && typeof body === "object" && "error" in body
          ? String((body as { error: unknown }).error)
          : `Reasoning workflow returned HTTP ${response.status}.`;
        throw new Error(message);
      }
      setReasoningResult(parseReasoningResult(body));
    } catch (reason) {
      setReasoningError(reason instanceof Error ? reason.message : "The reasoning workflow failed.");
    } finally {
      setReasoningBusy(false);
    }
  }

  const chosenSectors = useMemo(
    () => new Set(data.observations.filter((o) => selected.includes(o.id)).map((o) => o.sector)),
    [data.observations, selected],
  );
  const decisionsByBrief = useMemo(() => {
    const byBrief = new Map<string, Decision>();
    for (const decision of data.decisions) {
      byBrief.set(decision.brief_id, decision);
    }
    return byBrief;
  }, [data.decisions]);

  if (state === "loading") return <p>Loading VIREÁX…</p>;
  if (state === "login") return <p className={styles.notice}>Sign in with your Civilisation.One account to use the agent. <Link href="/login">Go to sign in</Link>.</p>;
  if (state === "error") return <p role="alert" className={styles.notice}>{error} <button onClick={() => void load()}>Retry</button></p>;

  return (
    <div className={styles.workspace}>
      <div className={styles.banner}>Pilot · Authenticated · Explicit sharing · No automatic physical actions. A review approval records intent only; it does not authorise deployment.</div>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <section className={styles.panel} aria-labelledby="reasoning-title">
        <h2 id="reasoning-title">Reasoning and decision review</h2>
        <p>
          Run a bounded five-stage review: faithful reflection, evidence ledger, independent criticism,
          consistency review, and synthesis. All roles use the same configured provider and model; role
          prompts are not independent agents or independent evidence.
        </p>
        <p className={styles.notice}>
          Your claim and evidence are sent to the server-configured model provider. Do not include sensitive
          personal information. VIREÁX does not save this task or result; provider-side processing and
          retention follow that provider&apos;s terms. No browsing or executable checks are available.
        </p>
        <p className={styles.hint}>
          {reasoningProvider === null
            ? "Checking server-configured provider…"
            : reasoningProvider.providerConfigured
              ? `Configured provider: ${reasoningProvider.provider} · ${reasoningProvider.model}. Each run makes up to five model calls; provider charges may apply.`
              : "Reasoning is unavailable until an administrator configures a supported provider on the server."}
        </p>
        <form className={styles.form} onSubmit={runReasoning}>
          <label>
            Claim or decision question
            <textarea required maxLength={4000} value={reasoningClaim} onChange={(event) => setReasoningClaim(event.target.value)} />
          </label>
          <label>
            Evidence packet (optional; paste the material you want reviewed)
            <textarea maxLength={8000} value={reasoningEvidence} onChange={(event) => setReasoningEvidence(event.target.value)} />
          </label>
          <label className={styles.check}>
            <input type="checkbox" checked={reasoningConsent} onChange={(event) => setReasoningConsent(event.target.checked)} />
            I understand this content will be sent to the configured model provider for this review.
          </label>
          <button type="submit" disabled={reasoningBusy || !reasoningConsent || !reasoningProvider?.providerConfigured}>
            {reasoningBusy ? "Running bounded review…" : "Review claim"}
          </button>
        </form>
        {reasoningError && <p className={styles.error} role="alert">{reasoningError}</p>}
        {reasoningResult && (
          <article className={styles.reasoningResult} aria-label="Reasoning review result">
            <header>
              <h3>Review report</h3>
              <small>Task {reasoningResult.taskId} · {reasoningResult.audit.provider}/{reasoningResult.audit.model}</small>
            </header>
            <p><strong>Summary:</strong> {reasoningResult.outputs.synthesis.summary}</p>
            <p><strong>Recommendation:</strong> {reasoningResult.outputs.synthesis.recommendation}</p>
            <div className={styles.reasoningColumns}>
              <section>
                <h4>Claim and reasoning</h4>
                <p>{reasoningResult.outputs.reasoning.user_claim}</p>
                <ul>{reasoningResult.outputs.reasoning.reasoning_map.map((item, index) => <li key={`reason-${index}`}>{item}</li>)}</ul>
                {reasoningResult.outputs.reasoning.possible_interpretations.length > 0 && <>
                  <h4>Possible interpretations</h4>
                  <ul>{reasoningResult.outputs.reasoning.possible_interpretations.map((item, index) => <li key={`interpretation-${index}`}>{item}</li>)}</ul>
                </>}
                <h4>Known from the supplied packet</h4>
                <ul>{reasoningResult.outputs.synthesis.known.map((item, index) => <li key={`known-${index}`}>{item}</li>)}</ul>
                <h4>Assumptions</h4>
                <ul>{[...reasoningResult.outputs.reasoning.assumptions, ...reasoningResult.outputs.synthesis.assumptions].map((item, index) => <li key={`assumption-${index}`}>{item}</li>)}</ul>
                <h4>Unknowns</h4>
                <ul>{[...reasoningResult.outputs.reasoning.unknowns, ...reasoningResult.outputs.synthesis.unknown].map((item, index) => <li key={`unknown-${index}`}>{item}</li>)}</ul>
              </section>
              <section>
                <h4>Evidence claim ledger</h4>
                {reasoningResult.outputs.research.claim_ledger.length
                  ? <ul>{reasoningResult.outputs.research.claim_ledger.map((item, index) => <li key={`claim-${index}`}><strong>{item.status}:</strong> {item.claim}<small>{item.reasoning}</small>{item.evidence_refs.length > 0 && <small>References: {item.evidence_refs.join(", ")}</small>}</li>)}</ul>
                  : <p>No evidence-backed claims were identified.</p>}
                {reasoningResult.outputs.research.source_refs.length > 0 && <p><small>Packet references only: {reasoningResult.outputs.research.source_refs.join(", ")}</small></p>}
                {reasoningResult.outputs.research.calculation_results.length > 0 && <>
                  <h4>Calculations reported</h4>
                  <ul>{reasoningResult.outputs.research.calculation_results.map((item, index) => <li key={`calculation-${index}`}>{item}</li>)}</ul>
                </>}
                {reasoningResult.outputs.research.contradictions.length > 0 && <>
                  <h4>Potential contradictions</h4>
                  <ul>{reasoningResult.outputs.research.contradictions.map((item, index) => <li key={`contradiction-${index}`}>{item}</li>)}</ul>
                </>}
                <h4>Strongest alternative</h4>
                <p>{reasoningResult.outputs.critic.strongest_alternative || reasoningResult.outputs.synthesis.strongest_alternative || "No distinct alternative was identified."}</p>
              </section>
            </div>
            <h4>Objections and tests</h4>
            {reasoningResult.outputs.critic.objections.length
              ? <ul>{reasoningResult.outputs.critic.objections.map((item, index) => <li key={`objection-${index}`}><strong>{item.severity.toUpperCase()}:</strong> {item.objection}{item.counterexample && <small>Counterexample: {item.counterexample}</small>}{item.test && <small>Possible test: {item.test}</small>}</li>)}</ul>
              : <p>No specific objections were returned; this is not evidence that the claim is correct.</p>}
            <h4>Options and trade-offs</h4>
            <ul>{reasoningResult.outputs.synthesis.options.map((item, index) => <li key={`option-${index}`}>{item}</li>)}</ul>
            <ul>{reasoningResult.outputs.synthesis.tradeoffs.map((item, index) => <li key={`tradeoff-${index}`}>{item}</li>)}</ul>
            {(reasoningResult.outputs.synthesis.sensitivity.length > 0 || reasoningResult.outputs.synthesis.reversal_conditions.length > 0) && <>
              <h4>Sensitivity and reversal conditions</h4>
              <ul>{[...reasoningResult.outputs.synthesis.sensitivity, ...reasoningResult.outputs.synthesis.reversal_conditions].map((item, index) => <li key={`sensitivity-${index}`}>{item}</li>)}</ul>
            </>}
            {reasoningResult.outputs.synthesis.next_evidence.length > 0 && <>
              <h4>Evidence that could change the conclusion</h4>
              <ul>{reasoningResult.outputs.synthesis.next_evidence.map((item, index) => <li key={`next-evidence-${index}`}>{item}</li>)}</ul>
            </>}
            <h4>Next action and practice</h4>
            <p><strong>{reasoningResult.outputs.synthesis.next_action}</strong></p>
            <p>{reasoningResult.outputs.synthesis.training_exercise}</p>
            <ul>{reasoningResult.outputs.synthesis.exercise_rubric.map((item, index) => <li key={`rubric-${index}`}>{item}</li>)}</ul>
            {reasoningResult.outputs.synthesis.retest_plan.length > 0 && <p><strong>Suggested retest:</strong> {reasoningResult.outputs.synthesis.retest_plan.join(" ")}</p>}
            <details>
              <summary>Verification limits and stage audit</summary>
              <p>{reasoningResult.audit.verificationStatus}: {reasoningResult.audit.verificationNote}</p>
              {reasoningResult.audit.unresolvedUncertainty.length > 0 && <ul>{reasoningResult.audit.unresolvedUncertainty.map((item, index) => <li key={`uncertainty-${index}`}>{item}</li>)}</ul>}
              <ul>{reasoningResult.outputs.verification.limitations.map((item, index) => <li key={`limit-${index}`}>{item}</li>)}</ul>
              <ul>{reasoningResult.outputs.verification.checks_performed.map((item, index) => <li key={`check-${index}`}>{item}</li>)}</ul>
              <ul>{reasoningResult.audit.stages.map((stage) => <li key={stage.stage}>{stage.stage}: {stage.status}, {stage.durationMs} ms{stage.outputHash ? ` · ${stage.outputHash}` : ""}</li>)}</ul>
              {reasoningResult.outputs.synthesis.needs_user_input && <p>The model indicates that clarification may be needed before relying on this recommendation.</p>}
              <p>Result not stored by VIREÁX. No model output authorises action.</p>
            </details>
          </article>
        )}
      </section>
      <div className={styles.columns}>
        <section className={styles.panel}>
          <h2>1 · Record an observation</h2>
          <p>Enter a coarse sector measurement. Never include personal details or precise household locations.</p>
          <form className={styles.form} onSubmit={addObservation}>
            <label>Sector<select value={sector} onChange={(e) => setSector(e.target.value as Sector)}>{sectors.map((s) => <option key={s}>{s}</option>)}</select></label>
            <label>Metric<input required maxLength={80} value={metric} onChange={(e) => setMetric(e.target.value)} placeholder="Example: litres supplied per day" /></label>
            <div className={styles.row}>
              <label>Value<input required type="number" step="any" value={value} onChange={(e) => setValue(e.target.value)} /></label>
              <label>Unit<input required maxLength={24} value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="L/day" /></label>
            </div>
            <label>Evidence link (optional)<input type="url" maxLength={400} value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://…" /></label>
            <label>Visibility<select value={visibility} onChange={(e) => { setVisibility(e.target.value as Visibility); setShareConsent(false); }}><option value="private">Private to me</option><option value="collective">Share with signed-in members</option></select></label>
            {visibility === "collective" && <label className={styles.check}><input type="checkbox" checked={shareConsent} onChange={(e) => setShareConsent(e.target.checked)} /> I agree to share this measurement and its source link with signed-in members. Other members may save it in a brief; later withdrawal cannot erase copies already incorporated in their briefs.</label>}
            <button disabled={busy || (visibility === "collective" && !shareConsent)}>Save observation</button>
          </form>
        </section>
        <section className={styles.panel}>
          <h2>2 · Select evidence</h2>
          <p>Choose 2–8 observations from at least two sectors. Shared observations show their measurements but not their contributor identity.</p>
          <ul className={styles.list}>{data.observations.map((o) => <li key={o.id}>
            <label className={styles.check}>
              <input type="checkbox" checked={selected.includes(o.id)} onChange={() => toggle(o.id)} />
              <span><strong>{o.sector} · {o.metric}</strong><small>{o.value} {o.unit} · {new Date(o.observed_at).toLocaleDateString()} · {o.mine ? "My observation" : "Shared"}</small>
                {o.source_url && <a href={o.source_url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>Evidence source</a>}</span>
            </label>
            {o.mine && <button type="button" disabled={busy} onClick={() => void withdraw(o.id)}>Delete observation</button>}
          </li>)}</ul>
          {data.observations.length === 0 && <p>No observations yet. Record one in each of two sectors.</p>}
          <button disabled={busy || selected.length < 2 || chosenSectors.size < 2} onClick={() => void makeBrief()}>Generate evidence brief</button>
          <small className={styles.hint}>The agent compares descriptions and proposes verification steps. It makes no causal or safety claim.</small>
        </section>
      </div>
      <section className={styles.panel}>
        <h2>3 · Review and decide</h2>
        {data.briefs.length === 0 && <p>No briefs yet. Select observations above to create one.</p>}
        <div className={styles.briefs}>{data.briefs.map((brief) => {
          const decision = decisionsByBrief.get(brief.id);
          return <article key={brief.id} className={styles.brief}>
            <small>{new Date(brief.created_at).toLocaleString()} · {brief.observation_ids.length} source records</small>
            <h3>Cross-sector brief</h3>
            <p>{brief.summary}</p>
            <p><strong>Suggested next step:</strong> {brief.recommendation}</p>
            <p className={styles.caveat}>{brief.caveat}</p>
            <details><summary>Evidence receipt</summary><code>{brief.evidence_hash}</code><p>Source IDs: {brief.observation_ids.join(", ")}</p></details>
            {decision ? <p className={styles.status}><strong>{decision.decision === "approved_for_review" ? "Approved for human review" : "Rejected"}</strong> · {decision.rationale}</p>
              : decisionFor === brief.id ? <form className={styles.form} onSubmit={(e) => { e.preventDefault(); void decide(brief.id, "approved_for_review"); }}>
                <label>Decision rationale<textarea required minLength={10} maxLength={500} value={rationale} onChange={(e) => setRationale(e.target.value)} /></label>
                <div className={styles.row}><button disabled={busy || rationale.trim().length < 10}>Approve for review</button><button type="button" disabled={busy || rationale.trim().length < 10} onClick={() => void decide(brief.id, "rejected")}>Reject</button></div>
              </form> : <button onClick={() => { setDecisionFor(brief.id); setRationale(""); }}>Record decision</button>}
          </article>;
        })}</div>
      </section>
    </div>
  );
}
