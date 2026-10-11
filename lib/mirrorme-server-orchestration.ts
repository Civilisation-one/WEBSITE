import {
  orchestrationStages,
  type ModelRoute,
  type OrchestrationStage,
} from "./mirrorme-orchestration-contract.v1";
import { createHttpModelAdapter, type HttpAdapterConfig, type HttpProviderId } from "./mirrorme-provider-adapters";
import type { AdapterResolver } from "./mirrorme-orchestrator";

const providers: readonly HttpProviderId[] = ["openai", "anthropic", "gemini", "xai", "deepseek", "ollama"];

const defaults: Record<HttpProviderId, { model: string; keyEnv?: string; modelEnv?: string }> = {
  openai: { model: "gpt-5-mini", keyEnv: "OPENAI_API_KEY", modelEnv: "OPENAI_MODEL" },
  anthropic: { model: "claude-haiku-4-5", keyEnv: "ANTHROPIC_API_KEY", modelEnv: "ANTHROPIC_MODEL" },
  gemini: { model: "gemini-2.5-flash", keyEnv: "GEMINI_API_KEY", modelEnv: "GEMINI_MODEL" },
  xai: { model: "grok-4.3", keyEnv: "XAI_API_KEY", modelEnv: "XAI_MODEL" },
  deepseek: { model: "deepseek-chat", keyEnv: "DEEPSEEK_API_KEY", modelEnv: "DEEPSEEK_MODEL" },
  ollama: { model: "llama3.2:3b", modelEnv: "OLLAMA_MODEL" },
};

function envName(stage: OrchestrationStage, suffix: "PROVIDER" | "MODEL") {
  return `MIRRORME_${stage.replace(/(^|-)([a-z])/g, (_, _dash, char: string) => char.toUpperCase()).replace(/-/g, "_").toUpperCase()}_${suffix}`;
}

export function resolveMirrorMeStageRoutes(): Record<OrchestrationStage, ModelRoute> {
  const defaultProvider = process.env.MIRRORME_DEFAULT_PROVIDER?.trim().toLowerCase();
  const routes = {} as Record<OrchestrationStage, ModelRoute>;
  for (const stage of orchestrationStages) {
    const configuredProvider = process.env[envName(stage, "PROVIDER")]?.trim().toLowerCase();
    if (!configuredProvider && !defaultProvider) {
      throw new Error("Every MirrorME stage needs an explicit provider, or MIRRORME_DEFAULT_PROVIDER must be set.");
    }
    const provider = (configuredProvider || defaultProvider) as HttpProviderId;
    if (!providers.includes(provider)) throw new Error("MirrorME orchestration provider configuration is invalid.");
    const providerDefaults = defaults[provider];
    const model = process.env[envName(stage, "MODEL")]?.trim() ||
      process.env[providerDefaults.modelEnv ?? ""]?.trim() ||
      providerDefaults.model;
    if (!model || model.length > 200) throw new Error("MirrorME orchestration model configuration is invalid.");
    routes[stage] = { provider, model };
  }
  const uniqueRoutes = new Set(Object.values(routes).map((route) => `${route.provider}/${route.model}`));
  if (uniqueRoutes.size < 2) {
    throw new Error("Multi-model orchestration requires at least two distinct configured provider/model routes.");
  }
  return routes;
}

export function createMirrorMeServerAdapterResolver(): AdapterResolver {
  const adapters = new Map<string, ReturnType<typeof createHttpModelAdapter>>();
  return (providerName, model) => {
    if (!providers.includes(providerName as HttpProviderId)) return undefined;
    const provider = providerName as HttpProviderId;
    const providerDefaults = defaults[provider];
    const apiKey = providerDefaults.keyEnv ? process.env[providerDefaults.keyEnv]?.trim() : undefined;
    if (providerDefaults.keyEnv && !apiKey) return undefined;
    const cacheKey = `${provider}:${model}`;
    const existing = adapters.get(cacheKey);
    if (existing) return existing;
    const config: HttpAdapterConfig = {
      provider,
      model,
      ...(apiKey ? { apiKey } : {}),
      ...(provider === "ollama" ? { baseUrl: process.env.OLLAMA_BASE_URL?.trim() } : {}),
    };
    try {
      const adapter = createHttpModelAdapter(config);
      adapters.set(cacheKey, adapter);
      return adapter;
    } catch {
      return undefined;
    }
  };
}
