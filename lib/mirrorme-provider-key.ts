export type ProviderId = "openai" | "anthropic" | "gemini" | "xai" | "deepseek" | "local";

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

/** Provider credentials are router-managed; the browser stores only the selected route hint. */
export function getProviderSnapshot() {
  return readSelectedProvider();
}

export function getServerProviderSnapshot() {
  return "openai";
}

export function readSelectedProvider(): ProviderId {
  try {
    const value = sessionStorage.getItem(selectedKey);
    return value === "openai" || value === "anthropic" || value === "gemini" ||
      value === "xai" || value === "deepseek" || value === "local" ? value : "openai";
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
