"use client";

import { type FormEvent, useEffect, useState } from "react";
import { clearProviderKey, readProviderKey, readSelectedProvider, saveProviderKey, saveSelectedProvider, type ProviderId, type RemoteProvider } from "@/lib/mirrorme-provider-key";
import SiteHeader from "@/components/SiteHeader";

const providers = [
  {
    id: "openai",
    shortName: "OA",
    name: "OpenAI",
    use: "General reasoning and coding",
    reference: "OPENAI_API_KEY",
  },
  {
    id: "anthropic",
    shortName: "AN",
    name: "Anthropic",
    use: "Analysis and independent review",
    reference: "ANTHROPIC_API_KEY",
  },
  {
    id: "gemini",
    shortName: "GE",
    name: "Google Gemini",
    use: "Multimodal analysis and research",
    reference: "GEMINI_API_KEY",
  },
  {
    id: "xai",
    shortName: "xAI",
    name: "xAI",
    use: "External reasoning provider",
    reference: "XAI_API_KEY",
  },
  {
    id: "deepseek",
    shortName: "DS",
    name: "DeepSeek",
    use: "Mathematics and code candidates",
    reference: "DEEPSEEK_API_KEY",
  },
  {
    id: "local",
    shortName: "LO",
    name: "Local / Ollama",
    use: "Private local inference",
    reference: "OLLAMA_BASE_URL",
  },
] as const;

const policies = {
  verification: {
    label: "Verification-first",
    description:
      "Generate independent candidates, measure disagreement, and require evaluation before a result can advance.",
    route: ["Capability match", "Parallel candidates", "Evaluator", "Authority gate"],
  },
  capability: {
    label: "Capability-first",
    description:
      "Select the strongest declared specialist for the task, then route its result through one independent verification pass.",
    route: ["Capability match", "Primary specialist", "Independent check", "Authority gate"],
  },
  local: {
    label: "Local-first",
    description:
      "Attempt private local inference first. Escalation to an external provider requires an explicit policy decision.",
    route: ["Local model", "Quality check", "Escalation decision", "Authority gate"],
  },
} as const;

type PolicyId = keyof typeof policies;

const agentRoles = [
  ["Coordinator", "Decomposes the request and assigns bounded tasks."],
  ["Research", "Retrieves evidence and attaches source provenance."],
  ["Mathematics", "Checks derivations, units, assumptions, and counterexamples."],
  ["Engineering", "Produces implementation candidates and test plans."],
  ["Verifier", "Compares outputs and measures unresolved disagreement."],
  ["Safety", "Applies policy, permission, and execution-authority constraints."],
] as const;

const orchestrationStages = [
  ["01", "Receive", "Accept the request without granting execution authority."],
  ["02", "Classify", "Identify task domain, risk, data needs, and required capabilities."],
  ["03", "Route", "Select providers and specialist roles using declared capabilities."],
  ["04", "Reason", "Run bounded candidate tasks independently or in parallel."],
  ["05", "Verify", "Compare evidence, provenance, confidence, and disagreement."],
  ["06", "Authorise", "Require the applicable human or policy gate before action."],
  ["07", "Return & audit", "Deliver the result and record the routing decision."],
] as const;

export default function ApiKeysRouter() {
  const [selectedProviderId, setSelectedProviderId] = useState("openai");
  const [policyId, setPolicyId] = useState<PolicyId>("verification");
  const [keyDraft, setKeyDraft] = useState("");
  const [savedProviders, setSavedProviders] = useState<ProviderId[]>([]);
  const [keyMessage, setKeyMessage] = useState("");

  useEffect(() => {
    setSavedProviders(providers.filter((provider) => provider.id !== "local" && readProviderKey(provider.id)).map((provider) => provider.id));
    setSelectedProviderId(readSelectedProvider());
  }, []);

  function handleSelectProvider(provider: ProviderId) {
    setSelectedProviderId(provider);
    setKeyDraft("");
    setKeyMessage("");
    try { saveSelectedProvider(provider); } catch (error) { setKeyMessage(error instanceof Error ? error.message : "Could not save selection."); }
  }

  function handleSaveKey(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      if (selectedProviderId === "local") return;
      saveProviderKey(selectedProviderId as RemoteProvider, keyDraft);
      setKeyDraft("");
      setSavedProviders((current) => [...new Set([...current, selectedProviderId as ProviderId])]);
      setKeyMessage("Key saved for this tab. MirrorME will use the selected provider.");
    } catch (error) {
      setKeyMessage(error instanceof Error ? error.message : "Could not save key.");
    }
  }

  function handleClearKey() {
    if (selectedProviderId === "local") return;
    clearProviderKey(selectedProviderId as RemoteProvider);
    setKeyDraft("");
    setSavedProviders((current) => current.filter((provider) => provider !== selectedProviderId));
    setKeyMessage("Key removed from this browser tab.");
  }
  const selectedProvider =
    providers.find((provider) => provider.id === selectedProviderId) ?? providers[0];
  const policy = policies[policyId];

  return (
    <div className="siteFrame">
      <SiteHeader />

      <main className="routerMain">
        <section className="routerHero" aria-labelledby="router-title">
          <div className="routerHeroCopy">
            <p className="eyebrow">Platform module 01</p>
            <h1 id="router-title">API Keys</h1>
            <h2>Multi-agent router &amp; orchestration</h2>
            <p>
              A secure control boundary for model-provider credentials, capability
              routing, independent verification, and explicitly authorised action.
            </p>
          </div>

          <aside className="routerBoundary" aria-label="Current security boundary">
            <div className="boundaryStatus">
              <span className="statusDot" aria-hidden="true" />
              <div>
                <small>Prototype status</small>
                <strong>{savedProviders.length ? `${savedProviders.length} provider key(s) saved for this tab` : "No browser key saved"}</strong>
              </div>
            </div>
            <dl>
              <div>
                <dt>Secret storage</dt>
                <dd>Session storage in this tab; server environment supported</dd>
              </div>
              <div>
                <dt>Execution authority</dt>
                <dd>Denied by default</dd>
              </div>
              <div>
                <dt>Routing policy</dt>
                <dd>Preview only</dd>
              </div>
            </dl>
          </aside>
        </section>

        <section className="routerPanel providerPanel" aria-labelledby="providers-title">
          <header className="routerSectionHeader">
            <div>
              <p className="eyebrow">Provider registry</p>
              <h2 id="providers-title">Credential connections</h2>
            </div>
            <p>
              Select a provider and save its key for this browser tab. MirrorME uses the
              selected provider for requests. Local Ollama uses server configuration.
            </p>
          </header>

          <div className="providerWorkspace">
            <div className="providerGrid" role="list" aria-label="Model providers">
              {providers.map((provider) => {
                const selected = selectedProvider.id === provider.id;

                return (
                  <button
                    key={provider.id}
                    type="button"
                    className={`providerCard${selected ? " selected" : ""}`}
                    aria-pressed={selected}
                    onClick={() => handleSelectProvider(provider.id)}
                  >
                    <span className="providerMonogram" aria-hidden="true">
                      {provider.shortName}
                    </span>
                    <span>
                      <strong>{provider.name}</strong>
                      <small>{provider.id === "local" ? "Server configured" : savedProviders.includes(provider.id) ? "Saved in this tab" : "Not saved in this tab"}</small>
                    </span>
                  </button>
                );
              })}
            </div>

            <article className="providerInspector" aria-live="polite">
              <div className="inspectorTitle">
                <span className="providerMonogram" aria-hidden="true">
                  {selectedProvider.shortName}
                </span>
                <div>
                  <small>Selected provider</small>
                  <h3>{selectedProvider.name}</h3>
                </div>
              </div>
              <dl>
                <div>
                  <dt>Intended use</dt>
                  <dd>{selectedProvider.use}</dd>
                </div>
                <div>
                  <dt>Configuration reference</dt>
                  <dd>
                    <code>{selectedProvider.reference}</code>
                  </dd>
                </div>
                <div>
                  <dt>Connection state</dt>
                  <dd>{selectedProvider.id === "local" ? "Requires OLLAMA_BASE_URL on server" : savedProviders.includes(selectedProvider.id) ? "Saved in this tab for MirrorME" : "Not saved in this tab"}</dd>
                </div>
              </dl>
              {selectedProvider.id !== "local" ? (
                <form className="providerKeyForm" onSubmit={handleSaveKey}>
                  <label htmlFor="provider-key">{selectedProvider.name} API key</label>
                  <input id="provider-key" type="password" autoComplete="off" spellCheck={false}
                    value={keyDraft} onChange={(event) => setKeyDraft(event.target.value)}
                    placeholder={savedProviders.includes(selectedProvider.id) ? "Enter a new key to replace" : "Enter key"} maxLength={512} />
                  <div className="providerKeyActions">
                    <button type="submit" disabled={!keyDraft.trim()}>Save for this tab</button>
                    {savedProviders.includes(selectedProvider.id) && <button type="button" onClick={handleClearKey}>Remove key</button>}
                  </div>
                  <p role="status">{keyMessage}</p>
                  <p>Saved in this browser tab’s session storage, not an encrypted vault. Scripts on this origin can access it. MirrorME sends the selected key to this site’s API and sends goal memory and chat to the selected provider. Closing the tab or removing the key clears it. For deployment, use authenticated server-side secret storage before offering persistent keys.</p>
                </form>
              ) : <p>Set OLLAMA_BASE_URL on the server to a trusted loopback Ollama endpoint, and optionally OLLAMA_MODEL. Selecting Local routes MirrorME to that server. No browser key is needed.</p>}
            </article>
          </div>
        </section>

        <section className="routerPanel routingPanel" aria-labelledby="routing-title">
          <header className="routerSectionHeader">
            <div>
              <p className="eyebrow">MKone routing policy</p>
              <h2 id="routing-title">Bounded model selection</h2>
            </div>
            <p>
              Policy choices below alter only this interface preview. They are not
              persisted and cannot invoke external models.
            </p>
          </header>

          <div className="routingWorkspace">
            <fieldset className="policySelector">
              <legend>Preview routing policy</legend>
              {(Object.keys(policies) as PolicyId[]).map((id) => (
                <label key={id} className={policyId === id ? "selected" : undefined}>
                  <input
                    type="radio"
                    name="routing-policy"
                    value={id}
                    checked={policyId === id}
                    onChange={() => setPolicyId(id)}
                  />
                  <span>
                    <strong>{policies[id].label}</strong>
                    <small>{policies[id].description}</small>
                  </span>
                </label>
              ))}
            </fieldset>

            <article className="routePreview" aria-live="polite">
              <p className="eyebrow">Current preview</p>
              <h3>{policy.label}</h3>
              <p>{policy.description}</p>
              <ol>
                {policy.route.map((step, index) => (
                  <li key={step}>
                    <span>{String(index + 1).padStart(2, "0")}</span>
                    {step}
                  </li>
                ))}
              </ol>
            </article>
          </div>
        </section>

        <section className="routerPanel rolesPanel" aria-labelledby="roles-title">
          <header className="routerSectionHeader">
            <div>
              <p className="eyebrow">Agent registry</p>
              <h2 id="roles-title">Specialist roles</h2>
            </div>
            <p>
              Roles describe bounded responsibilities. They do not imply autonomous
              authority or an active agent connection.
            </p>
          </header>
          <div className="agentRoleGrid">
            {agentRoles.map(([name, description], index) => (
              <article key={name}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <h3>{name}</h3>
                <p>{description}</p>
                <small>Definition only</small>
              </article>
            ))}
          </div>
        </section>

        <section
          className="routerPanel orchestrationPanel"
          aria-labelledby="orchestration-title"
        >
          <header className="routerSectionHeader">
            <div>
              <p className="eyebrow">Controlled workflow</p>
              <h2 id="orchestration-title">Orchestration lifecycle</h2>
            </div>
            <p>
              Every transition carries task identity, provenance, policy state,
              uncertainty, and an explicit authority boundary.
            </p>
          </header>
          <ol className="orchestrationFlow">
            {orchestrationStages.map(([number, title, description]) => (
              <li key={number}>
                <span>{number}</span>
                <div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="routerRule">
            Model output ≠ validated claim ≠ execution authority
          </div>
        </section>
      </main>

      <footer className="siteFooter">
        <span>© 2026 Civilisation.One</span>
        <span>Prototype · Tab-scoped provider keys</span>
      </footer>
    </div>
  );
}
