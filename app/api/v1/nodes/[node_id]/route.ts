import { NextRequest, NextResponse } from "next/server";
import { getNodeById, updateNodeMetadata } from "@/lib/registry/repository";
import { canUpdateNode } from "@/lib/registry/permissions";
import {
  VALID_VISIBILITIES,
  isUuid,
  sanitizePublicNode,
  validateCoordinatePair,
} from "@/lib/registry/validation";
import type { RegistryVisibility } from "@/lib/registry/types";
import { handleRegistryError, requireAuthenticatedActor } from "@/app/api/v1/_auth";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ node_id: string }> },
) {
  const { node_id } = await context.params;
  if (!isUuid(node_id)) {
    return NextResponse.json(
      { error: "node_id must be a valid UUID", code: "INVALID_UUID" },
      { status: 400 },
    );
  }

  try {
    const node = await getNodeById(node_id);
    const publicNode = node ? sanitizePublicNode(node) : null;
    if (!publicNode) {
      return NextResponse.json(
        { error: "Node not found", code: "NOT_FOUND" },
        { status: 404 },
      );
    }
    return NextResponse.json({ node: publicNode });
  } catch (error) {
    return handleRegistryError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ node_id: string }> },
) {
  const { node_id } = await context.params;
  if (!isUuid(node_id)) {
    return NextResponse.json(
      { error: "node_id must be a valid UUID", code: "INVALID_UUID" },
      { status: 400 },
    );
  }

  const actor = await requireAuthenticatedActor(request, "NODE_OPERATOR");
  if (actor instanceof NextResponse) return actor;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body", code: "INVALID_JSON" },
      { status: 400 },
    );
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { error: "Request body must be a JSON object", code: "VALIDATION_ERROR" },
      { status: 400 },
    );
  }

  try {
    const existing = await getNodeById(node_id, true);
    if (!existing) {
      return NextResponse.json(
        { error: "Node not found", code: "NOT_FOUND" },
        { status: 404 },
      );
    }
    if (!canUpdateNode(actor, existing)) {
      return NextResponse.json(
        { error: "Not authorized to update this node", code: "FORBIDDEN" },
        { status: 403 },
      );
    }

    const input = body as Record<string, unknown>;
    const patch: {
      display_name?: string;
      description?: string | null;
      visibility?: RegistryVisibility;
      public_latitude?: number | null;
      public_longitude?: number | null;
    } = {};

    if (input.display_name !== undefined) {
      if (typeof input.display_name !== "string" || input.display_name.trim().length < 1 || input.display_name.trim().length > 160) {
        return NextResponse.json(
          { error: "display_name must be between 1 and 160 characters", code: "VALIDATION_ERROR" },
          { status: 400 },
        );
      }
      patch.display_name = input.display_name.trim();
    }

    if (input.description !== undefined) {
      if (input.description !== null && (typeof input.description !== "string" || input.description.length > 2000)) {
        return NextResponse.json(
          { error: "description must be 2000 characters or fewer", code: "VALIDATION_ERROR" },
          { status: 400 },
        );
      }
      patch.description = input.description as string | null;
    }

    if (input.visibility !== undefined) {
      if (typeof input.visibility !== "string" || !VALID_VISIBILITIES.includes(input.visibility as RegistryVisibility)) {
        return NextResponse.json(
          { error: "Invalid visibility", code: "VALIDATION_ERROR" },
          { status: 400 },
        );
      }
      patch.visibility = input.visibility as RegistryVisibility;
    }

    if (input.public_latitude !== undefined || input.public_longitude !== undefined) {
      const coords = validateCoordinatePair(input.public_latitude, input.public_longitude);
      if (!coords.ok) {
        return NextResponse.json(
          { error: coords.error, code: "VALIDATION_ERROR" },
          { status: 400 },
        );
      }
      if (existing.node_type === "MEMBER" && (coords.latitude !== null || coords.longitude !== null)) {
        return NextResponse.json(
          { error: "MEMBER nodes must not publish coordinates", code: "VALIDATION_ERROR" },
          { status: 400 },
        );
      }
      patch.public_latitude = coords.latitude;
      patch.public_longitude = coords.longitude;
    }

    const updated = await updateNodeMetadata(node_id, patch);
    return NextResponse.json({ node: updated });
  } catch (error) {
    return handleRegistryError(error);
  }
}
