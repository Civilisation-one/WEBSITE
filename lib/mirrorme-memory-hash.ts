import { createHash } from "node:crypto";
import type { MirrorMeMemoryDraft } from "@/lib/mirrorme-contract";

/**
 * Canonical v1 fingerprint of the goal-memory payload the user approved.
 *
 * Mirrors the database rule in MirrorME migration 0002: an approval is bound
 * to the exact payload, so the audit records a hash of the content itself
 * rather than a client-supplied revision number. Identifiers, revision and
 * timestamps are excluded; only the five user-approved fields count.
 */
export const MEMORY_PAYLOAD_HASH_VERSION = 1;

export function mirrorMeMemoryPayloadSha256(memory: MirrorMeMemoryDraft): string {
  const canonical = JSON.stringify({
    v: MEMORY_PAYLOAD_HASH_VERSION,
    name: memory.name,
    location: memory.location,
    dreamGoal: memory.dreamGoal,
    milestone90Days: memory.milestone90Days,
    obstacle: memory.obstacle,
  });
  return `sha256:${createHash("sha256").update(canonical, "utf8").digest("hex")}`;
}
