"use client";

import { type FormEvent, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type {
  ChatMessage,
  MirrorMeMemory,
  MirrorMeMemoryDraft,
  MirrorMeSession,
  RouterResponse,
  StoredInteraction,
} from "@/lib/mirrorme-contract";
import {
  createId,
  endSession,
  forgetMemory,
  readInteractions,
  readMemory,
  readSession,
  saveMemory,
  startSession,
  storeInteraction,
} from "@/lib/mirrorme-storage";
import styles from "./MirrorMeWorkspace.module.css";
import { getProviderSnapshot, getServerProviderSnapshot, readProviderKey, readSelectedProvider, subscribeProviderChanges, type ProviderId } from "@/lib/mirrorme-provider-key";

const emptyDraft: MirrorMeMemoryDraft = {
  name: "",
  location: "",
  dreamGoal: "",
  milestone90Days: "",
  obstacle: "",
};

function memoryToDraft(memory: MirrorMeMemory): MirrorMeMemoryDraft {
  return {
    name: memory.name,
    location: memory.location,
    dreamGoal: memory.dreamGoal,
    milestone90Days: memory.milestone90Days,
    obstacle: memory.obstacle,
  };
}

function welcomeMessage(memory: MirrorMeMemory): ChatMessage {
  return {
    id: createId(),
    role: "assistant",
    content: `Goal memory revision ${memory.revision} is active. Ask for a practical next step toward “${memory.dreamGoal}”. Each router response will include an inspectable audit record.`,
  };
}

function isRouterResponse(value: unknown): value is RouterResponse {
  if (!value || typeof value !== "object") return false;
  const response = value as Partial<RouterResponse>;
  return (
    response.schemaVersion === "c1.mirrorme.router.response.v1" &&
    typeof response.message === "string" &&
    Boolean(response.audit?.auditId)
  );
}

function shortValue(value: string) {
  return value.length > 18 ? `${value.slice(0, 16)}…` : value;
}

export default function MirrorMeWorkspace() {
  const [ready, setReady] = useState(false);
  const [accountAuthenticated, setAccountAuthenticated] = useState(false);
  const [authenticationRequired, setAuthenticationRequired] = useState(false);
  const [orchestrationEnabled, setOrchestrationEnabled] = useState(false);
  const [browserKeysSupported, setBrowserKeysSupported] = useState(false);
  const [providerStatusAvailable, setProviderStatusAvailable] = useState(false);
  const [providerConfiguredById, setProviderConfiguredById] = useState<Record<string, boolean>>({});
  const [providerProcessingConsent, setProviderProcessingConsent] = useState(false);
  const selectedProvider = useSyncExternalStore(subscribeProviderChanges, getProviderSnapshot, getServerProviderSnapshot).split("|")[0];
  const [session, setSession] = useState<MirrorMeSession | null>(null);
  const [memory, setMemory] = useState<MirrorMeMemory | null>(null);
  const [draft, setDraft] = useState<MirrorMeMemoryDraft>(emptyDraft);
  const [consent, setConsent] = useState(false);
  const [editingMemory, setEditingMemory] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [interactions, setInteractions] = useState<StoredInteraction[]>([]);
  const [input, setInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [forgetArmed, setForgetArmed] = useState(false);

  useEffect(() => {
    void fetch("/api/auth/me", { cache: "no-store" })
      .then((response) => response.json())
      .then((body: unknown) => {
        if (body && typeof body === "object" && "authenticated" in body) {
          setAccountAuthenticated((body as { authenticated?: unknown }).authenticated === true);
        }
      })
      .catch(() => setAccountAuthenticated(false));
    void fetch("/api/mirrorme", { cache: "no-store" })
      .then((response) => response.json())
      .then((body: unknown) => {
        if (!body || typeof body !== "object") return;
        const status = body as {
          orchestration?: unknown;
          authenticationRequired?: unknown;
          browserSessionKeySupported?: unknown;
          providerConfiguredById?: unknown;
        };
        setProviderStatusAvailable(true);
        setOrchestrationEnabled(status.orchestration === "five-stage-multi-model");
        setAuthenticationRequired(status.authenticationRequired === true);
        setBrowserKeysSupported(status.browserSessionKeySupported === true);
        if (status.providerConfiguredById && typeof status.providerConfiguredById === "object") {
          setProviderConfiguredById(status.providerConfiguredById as Record<string, boolean>);
        }
      })
      .catch(() => {
        // The API enforces its own controls; failure to read status never relaxes them.
        setAuthenticationRequired(true);
      });

    const activeSession = readSession();
    if (!activeSession) {
      setReady(true);
      return;
    }

    const storedMemory = readMemory();
    setSession(activeSession);
    setMemory(storedMemory);
    setDraft(storedMemory ? memoryToDraft(storedMemory) : emptyDraft);
    setInteractions(readInteractions());
    setMessages(storedMemory ? [welcomeMessage(storedMemory)] : []);
    setReady(true);
  }, []);

  const latestAudit = useMemo(
    () => messages.findLast((message) => Boolean(message.audit))?.audit,
    [messages],
  );
  const needsProviderConsent = !providerStatusAvailable || orchestrationEnabled ||
    (selectedProvider === "local"
      ? providerConfiguredById.local === true
      : providerConfiguredById[selectedProvider] === true || Boolean(readProviderKey(selectedProvider as ProviderId)));

  useEffect(() => {
    setProviderProcessingConsent(false);
  }, [selectedProvider, orchestrationEnabled]);

  function updateDraft(field: keyof MirrorMeMemoryDraft, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function handleMemorySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const cleaned = Object.fromEntries(
      Object.entries(draft).map(([key, value]) => [key, value.trim()]),
    ) as MirrorMeMemoryDraft;

    if (!Object.values(cleaned).every(Boolean)) {
      setError("Complete all five goal-memory fields before continuing.");
      return;
    }

    if (!consent) {
      setError("Your approval is required before this browser stores goal memory.");
      return;
    }

    const saved = saveMemory(cleaned);
    setMemory(saved);
    setDraft(memoryToDraft(saved));
    setEditingMemory(false);
    setConsent(false);
    setMessages([welcomeMessage(saved)]);
  }

  async function handleRouterRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const request = input.trim();
    if (!request || !session || !memory || submitting) return;
    if (authenticationRequired && !accountAuthenticated) {
      setError("Sign in to your Civilisation.One account before using the MirrorME API.");
      return;
    }
    if (needsProviderConsent && !providerProcessingConsent) {
      setError("Consent is required before sending this conversation and goal context to the configured model provider(s).");
      return;
    }

    const userMessage: ChatMessage = {
      id: createId(),
      role: "user",
      content: request,
    };
    const requestMessages = [...messages, userMessage].slice(-20);

    setMessages(requestMessages);
    setInput("");
    setSubmitting(true);
    setError("");

    try {
      const selectedProvider = readSelectedProvider();
      const apiKey = readProviderKey(selectedProvider);
      const headers: Record<string, string> = { "content-type": "application/json" };
      if (!orchestrationEnabled) {
        headers["x-mirrorme-provider"] = selectedProvider;
        if (apiKey && browserKeysSupported) headers["x-mirrorme-provider-key"] = apiKey;
      }
      const response = await fetch("/api/mirrorme", {
        method: "POST",
        headers,
        body: JSON.stringify({
          schemaVersion: "c1.mirrorme.router.request.v1",
          session: { sessionId: session.sessionId },
          memory,
          messages: requestMessages.map(({ role, content }) => ({ role, content })),
          ...(needsProviderConsent ? { providerProcessingConsent } : {}),
        }),
      });
      const body: unknown = await response.json().catch(() => null);

      if (!response.ok || !isRouterResponse(body)) {
        const detail =
          body && typeof body === "object" && "error" in body
            ? String((body as { error: unknown }).error)
            : `Router returned HTTP ${response.status}.`;
        throw new Error(detail);
      }

      const assistantMessage: ChatMessage = {
        id: createId(),
        role: "assistant",
        content: body.message,
        audit: body.audit,
        sources: body.sources,
      };
      const interaction: StoredInteraction = {
        schemaVersion: "c1.mirrorme.interaction.v1",
        storedAt: new Date().toISOString(),
        request,
        response: body.message,
        sources: body.sources,
        audit: body.audit,
      };

      storeInteraction(interaction);
      setInteractions(readInteractions());
      setMessages((current) => [...current, assistantMessage]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Router request failed.");
    } finally {
      setSubmitting(false);
    }
  }

  function beginMemoryEdit() {
    if (!memory) return;
    setDraft(memoryToDraft(memory));
    setConsent(false);
    setEditingMemory(true);
    setForgetArmed(false);
  }

  function handleForget() {
    if (!forgetArmed) {
      setForgetArmed(true);
      return;
    }

    forgetMemory();
    setMemory(null);
    setDraft(emptyDraft);
    setMessages([]);
    setInteractions([]);
    setEditingMemory(false);
    setConsent(false);
    setForgetArmed(false);
  }

  function handleEndSession() {
    endSession();
    setSession(null);
    setMessages([]);
    setError("");
  }

  function handleStartSession() {
    const newSession = startSession();
    const storedMemory = readMemory();
    setSession(newSession);
    setMemory(storedMemory);
    setDraft(storedMemory ? memoryToDraft(storedMemory) : emptyDraft);
    setInteractions(readInteractions());
    setMessages(storedMemory ? [welcomeMessage(storedMemory)] : []);
    setError("");
  }

  function exportAuditLog() {
    const payload = JSON.stringify(
      {
        schemaVersion: "c1.mirrorme.audit-export.v1",
        exportedAt: new Date().toISOString(),
        interactions,
      },
      null,
      2,
    );
    const url = URL.createObjectURL(
      new Blob([payload], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `mirrorme-audit-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (!ready) {
    return <div className={styles.loading}>Checking local session…</div>;
  }

  if (!session) {
    return (
      <section className={`${styles.onboarding} ${styles.sessionEntry}`} aria-labelledby="local-session-title">
        <div className={styles.onboardingIntro}>
          <p className={styles.sectionLabel}>Browser-local prototype</p>
          <h2 id="local-session-title">Start a MirrorME session</h2>
          <p>This workspace stores consented goal memory in this browser. A local session is not a QID account or proof of identity.</p>
          <div className={styles.boundaryNote}>
            <strong>Privacy boundary</strong>
            <span>Avoid passwords, health records, financial details and precise addresses. You can erase local memory from the workspace.</span>
          </div>
          <button type="button" onClick={handleStartSession}>Start local MirrorME</button>
        </div>
      </section>
    );
  }

  if (!memory || editingMemory) {
    return (
      <section className={styles.onboarding} aria-labelledby="onboarding-title">
        <div className={styles.onboardingIntro}>
          <p className={styles.sectionLabel}>
            {memory ? "Revise memory" : "Consent-based onboarding"}
          </p>
          <h2 id="onboarding-title">
            Store only what helps MirrorME support your goal.
          </h2>
          <p>
            This prototype keeps the following record in this browser&apos;s
            unencrypted local storage. It is sent with each router request and
            can be edited or erased here at any time.
          </p>
          <div className={styles.boundaryNote}>
            <strong>Privacy boundary</strong>
            <span>
              Use a broad location and avoid secrets, passwords, health records,
              financial data, or precise addresses.
            </span>
          </div>
        </div>

        <form className={styles.memoryForm} onSubmit={handleMemorySubmit}>
          <label>
            Preferred name
            <input
              required
              maxLength={80}
              value={draft.name}
              onChange={(event) => updateDraft("name", event.target.value)}
              placeholder="How should MirrorME address you?"
            />
          </label>
          <label>
            Broad location
            <input
              required
              maxLength={100}
              value={draft.location}
              onChange={(event) => updateDraft("location", event.target.value)}
              placeholder="Country or region — no street address"
            />
          </label>
          <label className={styles.wideField}>
            Dream goal
            <textarea
              required
              maxLength={800}
              value={draft.dreamGoal}
              onChange={(event) => updateDraft("dreamGoal", event.target.value)}
              placeholder="What meaningful outcome are you working toward?"
            />
          </label>
          <label>
            90-day milestone
            <textarea
              required
              maxLength={500}
              value={draft.milestone90Days}
              onChange={(event) => updateDraft("milestone90Days", event.target.value)}
              placeholder="What would visible progress look like?"
            />
          </label>
          <label>
            Current obstacle
            <textarea
              required
              maxLength={500}
              value={draft.obstacle}
              onChange={(event) => updateDraft("obstacle", event.target.value)}
              placeholder="What is getting in the way right now?"
            />
          </label>
          <label className={`${styles.consent} ${styles.wideField}`}>
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
            />
            <span>
              I have reviewed these exact fields and approve storing them, with
              the local audit ledger, in this browser. Any later change needs my
              approval again. I understand this is not encrypted account storage.
            </span>
          </label>
          {error && <p className={`${styles.error} ${styles.wideField}`}>{error}</p>}
          <div className={`${styles.formActions} ${styles.wideField}`}>
            {memory && (
              <button type="button" className={styles.secondaryButton} onClick={() => setEditingMemory(false)}>
                Cancel
              </button>
            )}
            <button type="submit">{memory ? "Approve new revision" : "Approve and store goal"}</button>
          </div>
        </form>
      </section>
    );
  }

  return (
    <section className={styles.workspace} aria-label="MirrorME goal workspace">
      <ol className={styles.progress} aria-label="Prototype flow status">
        <li className={styles.done}><b>01</b><span>Session</span><small>Active in tab</small></li>
        <li className={styles.done}><b>02</b><span>Onboarding</span><small>Consented</small></li>
        <li className={styles.done}><b>03</b><span>Memory</span><small>Approved · rev {memory.revision}</small></li>
        <li className={latestAudit ? styles.done : styles.current}><b>04</b><span>Router</span><small>{latestAudit ? "Complete" : "Ready"}</small></li>
        <li className={latestAudit ? styles.current : undefined}><b>05</b><span>Audit</span><small>{latestAudit ? "Inspectable" : "Awaiting request"}</small></li>
      </ol>

      <div className={styles.workspaceGrid}>
        <article className={styles.chatPanel}>
          <header className={styles.panelHeader}>
            <div>
              <p className={styles.sectionLabel}>MKone · Goal support route</p>
              <h2>Ask MirrorME</h2>
            </div>
            <span className={styles.advisoryBadge}>Advisory only</span>
          </header>

          <div className={styles.messages} aria-live="polite">
            {messages.map((message) => (
              <div key={message.id} className={`${styles.message} ${styles[message.role]}`}>
                <small>{message.role === "user" ? "You" : "MirrorME"}</small>
                <p>{message.content}</p>
                {message.sources?.length ? (
                  <div className={styles.auditCard}>
                    <small>Related Civilisation.One pages · project descriptions</small>
                    <ul>{message.sources.map((source) => (
                      <li key={source.href}><a href={source.href}>{source.title}</a></li>
                    ))}</ul>
                  </div>
                ) : null}
                {message.audit && (
                  <details className={styles.auditCard}>
                    <summary>Inspect response audit</summary>
                    <dl>
                      <div><dt>Audit ID</dt><dd>{shortValue(message.audit.auditId)}</dd></div>
                      <div><dt>Request hash</dt><dd>{shortValue(message.audit.requestHash)}</dd></div>
                      <div><dt>Memory reference</dt><dd>rev {message.audit.memory.revision}</dd></div>
                      {message.audit.memory.payloadSha256 && (
                        <div><dt>Memory fingerprint</dt><dd title={message.audit.memory.payloadSha256}>{shortValue(message.audit.memory.payloadSha256.replace(/^sha256:/, ""))}</dd></div>
                      )}
                      <div><dt>Route</dt><dd>{message.audit.route.selectedRoles.join(" → ")}</dd></div>
                      <div><dt>Provider</dt><dd>{message.audit.route.providerMode} · {message.audit.route.model}</dd></div>
                      <div><dt>Verification</dt><dd>{message.audit.validation.verification}</dd></div>
                      <div><dt>Authority</dt><dd>{message.audit.authority}</dd></div>
                      <div><dt>External action</dt><dd>{message.audit.executionPerformed ? "Executed" : "Not executed"}</dd></div>
                    </dl>
                  </details>
                )}
              </div>
            ))}
            {submitting && <div className={`${styles.message} ${styles.assistant}`}><small>Router</small><p>Validating and routing request…</p></div>}
          </div>

          {authenticationRequired && !accountAuthenticated && (
            <p className={styles.error}>Sign in is required for this API route. <a href="/login">Sign in to Civilisation.One</a>.</p>
          )}
          <form className={styles.promptForm} onSubmit={handleRouterRequest}>
            <label htmlFor="mirrorme-request">
              Router request · {orchestrationEnabled ? "multi-model route" : `${selectedProvider} selected`}
              {!orchestrationEnabled && <> (<a href="/api-keys">change provider</a>)</>}
            </label>
            <textarea
              id="mirrorme-request"
              value={input}
              maxLength={4000}
              onChange={(event) => setInput(event.target.value)}
              placeholder="What is the smallest useful step I can take this week?"
            />
            {needsProviderConsent && (
              <label className={styles.consent}>
                <input
                  type="checkbox"
                  checked={providerProcessingConsent}
                  onChange={(event) => setProviderProcessingConsent(event.target.checked)}
                />
                <span>
                  {orchestrationEnabled
                    ? "I consent to sending this conversation and selected goal-memory fields to all configured model providers for reasoning, research, criticism, review and synthesis."
                    : "I consent to sending this conversation and selected goal-memory fields to the configured model provider for processing."}
                  {" "}Providers may be operated by different companies. I will not include secrets or sensitive personal data. Model agreement is not proof that a claim is true.
                </span>
              </label>
            )}
            <div>
              <span>
                No external actions are executed. Goal memory and chat go to this site’s API. {orchestrationEnabled
                  ? "With your consent, the API sends this request to each configured model provider; the critic and verification stages are model review, not independent proof."
                  : "When a model provider is configured, the API sends the request to that provider."}
              </span>
              <button
                type="submit"
                disabled={!input.trim() || submitting || (authenticationRequired && !accountAuthenticated) || (needsProviderConsent && !providerProcessingConsent)}
              >
                {submitting ? "Routing…" : "Route request"}
              </button>
            </div>
          </form>
          {error && <p className={styles.error}>{error}</p>}
        </article>

        <aside className={styles.sidePanel}>
          <section>
            <header className={styles.sideHeader}>
              <div><p className={styles.sectionLabel}>Approved memory</p><h2>{memory.name}</h2></div>
              <button type="button" onClick={beginMemoryEdit}>Edit</button>
            </header>
            <dl className={styles.memoryList}>
              <div><dt>Goal</dt><dd>{memory.dreamGoal}</dd></div>
              <div><dt>90-day milestone</dt><dd>{memory.milestone90Days}</dd></div>
              <div><dt>Obstacle</dt><dd>{memory.obstacle}</dd></div>
              <div><dt>Location</dt><dd>{memory.location}</dd></div>
              <div><dt>Revision</dt><dd>{memory.revision}</dd></div>
            </dl>
          </section>

          <section className={styles.ledger}>
            <header className={styles.sideHeader}>
              <div><p className={styles.sectionLabel}>Browser-local ledger</p><h2>{interactions.length} records</h2></div>
              <button type="button" onClick={exportAuditLog} disabled={!interactions.length}>Export</button>
            </header>
            {interactions.length ? (
              <ol>
                {interactions.slice(0, 5).map((interaction) => (
                  <li key={interaction.audit.auditId}>
                    <span>{shortValue(interaction.audit.auditId)}</span>
                    <time dateTime={interaction.storedAt}>{new Date(interaction.storedAt).toLocaleString()}</time>
                    <small>{interaction.audit.route.providerMode}</small>
                  </li>
                ))}
              </ol>
            ) : <p>No router responses stored yet.</p>}
          </section>

          <section className={styles.controls}>
            <p>
              Goal memory and audit records live only in this browser. Ending the
              session keeps memory; forgetting erases both from local storage.
            </p>
            <button type="button" onClick={handleEndSession}>End local session</button>
            <button type="button" className={styles.dangerButton} onClick={handleForget}>
              {forgetArmed ? "Confirm: erase memory and audits" : "Forget local memory"}
            </button>
          </section>
        </aside>
      </div>
    </section>
  );
}
