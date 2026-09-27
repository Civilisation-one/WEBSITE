const KEY = "c1.mirrorme.openai-api-key.tab.v1";

export function hasOpenAiKey() {
  try {
    return Boolean(sessionStorage.getItem(KEY));
  } catch {
    return false;
  }
}

export function readOpenAiKey() {
  try {
    return sessionStorage.getItem(KEY)?.trim() || null;
  } catch {
    return null;
  }
}

export function saveOpenAiKey(value: string) {
  const key = value.trim();
  if (!key || key.length > 512 || /[\r\n]/.test(key)) {
    throw new Error("Enter a valid OpenAI API key (up to 512 characters).");
  }
  try {
    sessionStorage.setItem(KEY, key);
  } catch {
    throw new Error("Session storage is unavailable. The key was not saved.");
  }
}

export function clearOpenAiKey() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Session storage may be disabled by the browser.
  }
}
