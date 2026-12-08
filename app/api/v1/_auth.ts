import { NextRequest, NextResponse } from "next/server";
import { verifyAccessToken, type AuthUser } from "@/lib/supabase-auth";
import type { RegistryActor, RegistryRole } from "@/lib/registry/types";
import { RegistryError } from "@/lib/registry/repository";

const ASSIGNABLE_ROLES: ReadonlySet<RegistryRole> = new Set([
  "MEMBER",
  "NODE_OPERATOR",
  "VERIFIER",
  "REGISTRY_ADMIN",
]);

/**
 * Resolves the actor's registry role from server-controlled Supabase `app_metadata`.
 * Never trusts client-writable `user_metadata` or escalates via route defaults.
 */
export function resolveRegistryRole(
  user: Pick<AuthUser, "app_metadata">,
  defaultRole: "MEMBER" | "NODE_OPERATOR" = "MEMBER",
): RegistryRole {
  const rawRole = user.app_metadata?.registry_role ?? user.app_metadata?.role;
  if (typeof rawRole === "string" && ASSIGNABLE_ROLES.has(rawRole as RegistryRole)) {
    return rawRole as RegistryRole;
  }
  return defaultRole;
}

export function extractAccessToken(request: NextRequest): string | null {
  const cookieToken = request.cookies.get("cv1_access_token")?.value?.trim();
  if (cookieToken) return cookieToken;

  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  return null;
}

export async function requireAuthenticatedActor(
  request: NextRequest,
  defaultRole: "MEMBER" | "NODE_OPERATOR" = "MEMBER",
): Promise<RegistryActor | NextResponse> {
  const token = extractAccessToken(request);
  if (!token) {
    return NextResponse.json(
      { error: "Authentication required", code: "UNAUTHENTICATED" },
      { status: 401 },
    );
  }

  try {
    const user = await verifyAccessToken(token);
    return {
      userId: user.id,
      role: resolveRegistryRole(user, defaultRole),
      isModelActor: false,
    };
  } catch {
    return NextResponse.json(
      { error: "Invalid or expired authentication token", code: "UNAUTHENTICATED" },
      { status: 401 },
    );
  }
}

export function handleRegistryError(error: unknown): NextResponse {
  if (error instanceof RegistryError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.status },
    );
  }
  return NextResponse.json(
    { error: "Unexpected registry error", code: "INTERNAL_ERROR" },
    { status: 500 },
  );
}
