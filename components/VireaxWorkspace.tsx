"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type { Brief, Decision, Observation, Sector, Visibility } from "@/lib/vireax";
import styles from "./VireaxWorkspace.module.css";

type VisibleObservation = Observation & { mine: boolean };
type Snapshot = { observations: VisibleObservation[]; briefs: Brief[]; decisions: Decision[] };
const sectors: Sector[] = ["water", "food", "energy", "education", "environment"];
const empty: Snapshot = { observations: [], briefs: [], decisions: [] };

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
