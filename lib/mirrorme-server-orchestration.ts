import {
  orchestrationStages,
  type ModelRoute,
  type OrchestrationStage,
} from "./mirrorme-orchestration-contract.v1";
import type { AdapterResolver } from "./mirrorme-orchestrator";
import {
  createRouterModelAdapter,
  ROUTER_MODEL_HINTS,
  routerConfig,
  type DataClass,
  type RouterConfig,
} from "./mkone-router";

/** Provider names a stage route may use. Each maps to a router hint, never to a provider endpoint. */
const providers = ["openai", "anthropic", "gemini", "xai", "deepseek", "ollama"] as const;
type RoutedProvider = (typeof providers)[number];
const dataClasses: readonly DataClass[] = ["public", "internal", "personal", "restricted"];

function envName(stage: OrchestrationStage, suffix: "PROVIDER" | "MODEL") {
  return `MIRRORME_${stage.toUpperCase().replace(/-/g, "_")}_${suffix}`;
}

/**
 * MirrorME requests can carry member goal memory, so they are sent as "personal" unless an
 * administrator sets MIRRORME_DATA_CLASSIFICATION. Under the router's current registry only
 * local models accept "personal"; sending MirrorME to cloud models is a registry/policy
 * decision for the owner, not something this site decides.
 */
export function mirrorMeDataClassification(env: Record<string, string | undefined> = process.env): DataClass {
  const value = env.MIRRORME_DATA_CLASSIFICATION?.trim().toLowerCase() as DataClass | undefined;
  return value && dataClasses.includes(value) ? value : "personal";
}

export function resolveMirrorMeStageRoutes(): Record<OrchestrationStage, ModelRoute> {
  const defaultProvider = process.env.MIRRORME_DEFAULT_PROVIDER?.trim().toLowerCase();
  const routes = {} as Record<OrchestrationStage, ModelRoute>;
  for (const stage of orchestrationStages) {
    const configuredProvider = process.env[envName(stage, "PROVIDER")]?.trim().toLowerCase();
    if (!configuredProvider && !defaultProvider) {
      throw new Error("Every MirrorME stage needs an explicit provider, or MIRRORME_DEFAULT_PROVIDER must be set.");
    }
    const provider = (configuredProvider || defaultProvider) as RoutedProvider;
    if (!providers.includes(provider)) throw new Error("MirrorME orchestration provider configuration is invalid.");
    // A stage model is a router registry id such as "anthropic/claude-sonnet-5-5".
    const model = process.env[envName(stage, "MODEL")]?.trim() || ROUTER_MODEL_HINTS[provider];
    if (!model || model.length > 200) throw new Error("MirrorME orchestration model configuration is invalid.");
    routes[stage] = { provider, model };
  }
  const uniqueRoutes = new Set(Object.values(routes).map((route) => `${route.provider}/${route.model}`));
  if (uniqueRoutes.size < 2) {
    throw new Error("Multi-model orchestration requires at least two distinct configured provider/model routes.");
  }
  return routes;
}

/**
 * Every stage adapter calls the MKONE router (ADR-001). Routes are hints: the router's policy
 * decides which model runs, and its receipt records the decision.
 */
export function createMirrorMeServerAdapterResolver(
  options: { config?: RouterConfig | null; fetchImpl?: typeof fetch; actorId?: string; traceId?: string } = {},
): AdapterResolver {
  const config = options.config === undefined ? routerConfig() : options.config;
  const dataClassification = mirrorMeDataClassification();
  const adapters = new Map<string, ReturnType<typeof createRouterModelAdapter>>();
  return (providerName, model) => {
    if (!config || !providers.includes(providerName as RoutedProvider)) return undefined;
    const cacheKey = `${providerName}:${model}`;
    const existing = adapters.get(cacheKey);
    if (existing) return existing;
    const adapter = createRouterModelAdapter({
      provider: providerName,
      model,
      purposePrefix: "mirrorme.orchestration",
      dataClassification,
      actorId: options.actorId ?? "website:mirrorme",
      traceId: options.traceId,
      config,
      fetchImpl: options.fetchImpl,
    });
    adapters.set(cacheKey, adapter);
    return adapter;
  };
}
