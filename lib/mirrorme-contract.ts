export type MirrorMeSession = {
  schemaVersion: "c1.mirrorme.session.v1";
  sessionId: string;
  startedAt: string;
  mode: "LOCAL_PROTOTYPE";
};

export type MirrorMeMemory = {
  schemaVersion: "c1.mirrorme.memory.v1";
  profileId: string;
  name: string;
  location: string;
  dreamGoal: string;
  milestone90Days: string;
  obstacle: string;
  revision: number;
  createdAt: string;
  updatedAt: string;
  consentedAt: string;
};

export type MirrorMeMemoryDraft = Pick<
  MirrorMeMemory,
  "name" | "location" | "dreamGoal" | "milestone90Days" | "obstacle"
>;

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  audit?: RouterAudit;
  sources?: WebsiteSourceReference[];
};

export type RouterAudit = {
  schemaVersion: "c1.mirrorme.router.audit.v1";
  auditId: string;
  status: "COMPLETED";
  requestHash: string;
  sessionHash: string;
  memory: {
    profileId: string;
    revision: number;
    /** Server-computed fingerprint of the exact user-approved goal memory. */
    payloadSha256: string;
  };
  route: {
    policy: "verification-first";
    orchestrationMode: "role-routed-single-provider" | "five-stage-multi-model";
    coordinator: "MKone Coordinator";
    selectedRoles: string[];
    providerMode:
      | "openai"
      | "anthropic"
      | "gemini"
      | "xai"
      | "deepseek"
      | "local"
      | "local-rules"
      | "local-rules-after-provider-error"
      | "multi-model-orchestration"
      | "mkone-router";
    model: string;
    /** Receipt reference from the MKONE router (ADR-001), when a model was called. */
    routerReceiptRef?: string;
  };
  validation: {
    input: "passed";
    provenance: "attached";
    verification: "not-run" | "deterministic-rules-only" | "model-review-only";
  };
  authority: "ADVISORY_ONLY";
  executionPerformed: false;
  startedAt: string;
  completedAt: string;
};

export type WebsiteSourceReference = { title: string; href: string; summary: string };

export type RouterResponse = {
  schemaVersion: "c1.mirrorme.router.response.v1";
  message: string;
  sources?: WebsiteSourceReference[];
  audit: RouterAudit;
};

export type StoredInteraction = {
  schemaVersion: "c1.mirrorme.interaction.v1";
  storedAt: string;
  request: string;
  response: string;
  sources?: WebsiteSourceReference[];
  audit: RouterAudit;
};
