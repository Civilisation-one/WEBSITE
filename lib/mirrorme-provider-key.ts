export const remoteProviders = ["openai", "anthropic", "gemini", "xai", "deepseek"] as const;
export type RemoteProvider = (typeof remoteProviders)[number];
export type ProviderId = RemoteProvider | "local";

const prefix = "c1.mirrorme.provider-key.tab.v1.";
const selectedKey = "c1.mirrorme.selected-provider.tab.v1";
const changedEvent = "c1.mirrorme.provider-changed";

function notifyProviderChange() {
  window.dispatchEvent(new Event(changedEvent));
}

export function subscribeProviderChanges(callback: () => void) {
  window.addEventListener(changedEvent, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(changedEvent, callback);
    window.removeEventListener("storage", callback);
  };
}

export function getProviderSnapshot() {
  const ids = remoteProviders.filter((id) => readProviderKey(id)).join(",");
  return `${readSelectedProvider()}|${ids}`;
}

export function getServerProviderSnapshot() {
  return "openai|";
}

function isRemoteProvider(value: string): value is RemoteProvider {
  return remoteProviders.some((id) => id === value);
}

export function readProviderKey(provider: ProviderId) {
  if (provider === "local") return null;
  try {
    return sessionStorage.getItem(prefix + provider)?.trim() ||
      (provider === "openai" ? sessionStorage.getItem("c1.mirrorme.openai-api-key.tab.v1")?.trim() : null) || null;
  } catch {
    return null;
  }
}

export function saveProviderKey(provider: RemoteProvider, value: string) {
  const key = value.trim();
  if (!key || key.length > 512 || /[\r\n]/.test(key)) throw new Error("Enter a valid API key (up to 512 characters).");
  try {
    sessionStorage.setItem(prefix + provider, key);
    if (provider === "openai") sessionStorage.removeItem("c1.mirrorme.openai-api-key.tab.v1");
    notifyProviderChange();
  } catch {
    throw new Error("Session storage is unavailable. The key was not saved.");
  }
}

export function clearProviderKey(provider: RemoteProvider) {
  try {
    sessionStorage.removeItem(prefix + provider);
    if (provider === "openai") sessionStorage.removeItem("c1.mirrorme.openai-api-key.tab.v1");
    notifyProviderChange();
  } catch {
    // Session storage may be disabled.
  }
}

export function readSelectedProvider(): ProviderId {
  try {
    const value = sessionStorage.getItem(selectedKey);
    return value && (isRemoteProvider(value) || value === "local") ? value : "openai";
  } catch {
    return "openai";
  }
}

export function saveSelectedProvider(provider: ProviderId) {
  try {
    sessionStorage.setItem(selectedKey, provider);
    notifyProviderChange();
  } catch {
    throw new Error("Session storage is unavailable. Provider selection was not saved.");
  }
}
