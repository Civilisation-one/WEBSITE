import type { RegistryActor, RegistryNode } from "./types";

const WRITE_ROLES = new Set(["MEMBER", "NODE_OPERATOR", "VERIFIER", "REGISTRY_ADMIN"]);
const VERIFIER_ROLES = new Set(["VERIFIER", "REGISTRY_ADMIN"]);

export function canCreateNode(actor: RegistryActor | null): boolean {
  if (!actor || actor.isModelActor) return false;
  return WRITE_ROLES.has(actor.role);
}

export function canUpdateNode(actor: RegistryActor | null, node: RegistryNode): boolean {
  if (!actor || actor.isModelActor) return false;
  if (actor.role === "REGISTRY_ADMIN") return true;
  return node.operator_id !== null && node.operator_id === actor.userId;
}

export function canSubmitAttestation(actor: RegistryActor | null, node: RegistryNode): boolean {
  if (!actor || actor.isModelActor) return false;
  if (actor.role === "REGISTRY_ADMIN" || actor.role === "VERIFIER") return true;
  return node.operator_id !== null && node.operator_id === actor.userId;
}

export function canSubmitTelemetry(actor: RegistryActor | null, node: RegistryNode): boolean {
  if (!actor || actor.isModelActor) return false;
  if (actor.role === "REGISTRY_ADMIN") return true;
  return node.operator_id !== null && node.operator_id === actor.userId;
}

/**
 * Enforces C1-WEB-V2-001 §7 & §10:
 * - A node operator cannot independently approve their own verification.
 * - Model outputs (VIREÁX / Thin Line Engine) cannot grant verification or admin permissions.
 */
export function canApproveVerification(actor: RegistryActor | null, node: RegistryNode): boolean {
  if (!actor || actor.isModelActor) return false;
  if (!VERIFIER_ROLES.has(actor.role)) return false;
  if (node.operator_id !== null && node.operator_id === actor.userId) return false;
  return true;
}

export function canRequestVerification(actor: RegistryActor | null, node: RegistryNode): boolean {
  return canUpdateNode(actor, node);
}

export function canSuspendNode(actor: RegistryActor | null): boolean {
  if (!actor || actor.isModelActor) return false;
  return actor.role === "REGISTRY_ADMIN";
}
