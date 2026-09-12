import type {
  MirrorMeMemory,
  MirrorMeMemoryDraft,
  MirrorMeSession,
  StoredInteraction,
} from "@/lib/mirrorme-contract";

const SESSION_KEY = "c1.mirrorme.session.v1";
const MEMORY_KEY = "c1.mirrorme.memory.v1";
const INTERACTIONS_KEY = "c1.mirrorme.interactions.v1";
const LEGACY_PROFILE_KEY = "mirrorme.profile.v1";
const MAX_INTERACTIONS = 50;

function browserReady() {
  return typeof window !== "undefined";
}

export function createId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function readSession(): MirrorMeSession | null {
  if (!browserReady()) return null;

  try {
    const value = window.sessionStorage.getItem(SESSION_KEY);
    if (!value) return null;
    const parsed = JSON.parse(value) as MirrorMeSession;
    return parsed.schemaVersion === "c1.mirrorme.session.v1" && parsed.sessionId
      ? parsed
      : null;
  } catch {
    window.sessionStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export function startSession(): MirrorMeSession {
  const session: MirrorMeSession = {
    schemaVersion: "c1.mirrorme.session.v1",
    sessionId: createId(),
    startedAt: new Date().toISOString(),
    mode: "LOCAL_PROTOTYPE",
  };

  window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export function endSession() {
  if (browserReady()) window.sessionStorage.removeItem(SESSION_KEY);
}

function validMemory(value: unknown): value is MirrorMeMemory {
  if (!value || typeof value !== "object") return false;
  const memory = value as Partial<MirrorMeMemory>;
  return (
    memory.schemaVersion === "c1.mirrorme.memory.v1" &&
    typeof memory.profileId === "string" &&
    typeof memory.name === "string" &&
    typeof memory.location === "string" &&
    typeof memory.dreamGoal === "string" &&
    typeof memory.revision === "number"
  );
}

function migrateLegacyMemory(): MirrorMeMemory | null {
  const legacyValue = window.localStorage.getItem(LEGACY_PROFILE_KEY);
  if (!legacyValue) return null;

  try {
    const legacy = JSON.parse(legacyValue) as {
      name?: unknown;
      location?: unknown;
      dream?: unknown;
    };
    if (
      typeof legacy.name !== "string" ||
      typeof legacy.location !== "string" ||
      typeof legacy.dream !== "string"
    ) {
      return null;
    }

    const now = new Date().toISOString();
    const memory: MirrorMeMemory = {
      schemaVersion: "c1.mirrorme.memory.v1",
      profileId: createId(),
      name: legacy.name,
      location: legacy.location,
      dreamGoal: legacy.dream,
      milestone90Days: "",
      obstacle: "",
      revision: 1,
      createdAt: now,
      updatedAt: now,
      consentedAt: now,
    };

    window.localStorage.setItem(MEMORY_KEY, JSON.stringify(memory));
    window.localStorage.removeItem(LEGACY_PROFILE_KEY);
    return memory;
  } catch {
    window.localStorage.removeItem(LEGACY_PROFILE_KEY);
    return null;
  }
}

export function readMemory(): MirrorMeMemory | null {
  if (!browserReady()) return null;

  try {
    const value = window.localStorage.getItem(MEMORY_KEY);
    if (!value) return migrateLegacyMemory();
    const parsed: unknown = JSON.parse(value);
    if (validMemory(parsed)) return parsed;
    window.localStorage.removeItem(MEMORY_KEY);
  } catch {
    window.localStorage.removeItem(MEMORY_KEY);
  }

  return migrateLegacyMemory();
}

export function saveMemory(draft: MirrorMeMemoryDraft): MirrorMeMemory {
  const previous = readMemory();
  const now = new Date().toISOString();
  const memory: MirrorMeMemory = {
    schemaVersion: "c1.mirrorme.memory.v1",
    profileId: previous?.profileId ?? createId(),
    ...draft,
    revision: (previous?.revision ?? 0) + 1,
    createdAt: previous?.createdAt ?? now,
    updatedAt: now,
    consentedAt: previous?.consentedAt ?? now,
  };

  window.localStorage.setItem(MEMORY_KEY, JSON.stringify(memory));
  return memory;
}

export function forgetMemory() {
  if (!browserReady()) return;
  window.localStorage.removeItem(MEMORY_KEY);
  window.localStorage.removeItem(LEGACY_PROFILE_KEY);
  window.localStorage.removeItem(INTERACTIONS_KEY);
}

export function readInteractions(): StoredInteraction[] {
  if (!browserReady()) return [];

  try {
    const value = window.localStorage.getItem(INTERACTIONS_KEY);
    if (!value) return [];
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredInteraction =>
        Boolean(
          item &&
            typeof item === "object" &&
            (item as StoredInteraction).schemaVersion ===
              "c1.mirrorme.interaction.v1",
        ),
    );
  } catch {
    window.localStorage.removeItem(INTERACTIONS_KEY);
    return [];
  }
}

export function storeInteraction(interaction: StoredInteraction) {
  const interactions = [interaction, ...readInteractions()].slice(
    0,
    MAX_INTERACTIONS,
  );
  window.localStorage.setItem(INTERACTIONS_KEY, JSON.stringify(interactions));
}
