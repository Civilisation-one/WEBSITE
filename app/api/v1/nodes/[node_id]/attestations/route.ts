import { NextRequest, NextResponse } from "next/server";
import { getNodeById, submitNodeAttestation } from "@/lib/registry/repository";
import { canSubmitAttestation } from "@/lib/registry/permissions";
import { isUuid, validateAttestationInput } from "@/lib/registry/validation";
import { handleRegistryError, requireAuthenticatedActor } from "@/app/api/v1/_auth";

export const dynamic = "force-dynamic";

export async function POST(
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

  const parsed = validateAttestationInput(body);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error, code: "VALIDATION_ERROR" },
      { status: 400 },
    );
  }

  try {
    const node = await getNodeById(node_id, true);
    if (!node) {
      return NextResponse.json(
        { error: "Node not found", code: "NOT_FOUND" },
        { status: 404 },
      );
    }
    if (!canSubmitAttestation(actor, node)) {
      return NextResponse.json(
        { error: "Not authorized to submit attestation for this node", code: "FORBIDDEN" },
        { status: 403 },
      );
    }
    const attestation = await submitNodeAttestation(node_id, actor.userId, parsed.data);
    return NextResponse.json({ attestation }, { status: 201 });
  } catch (error) {
    return handleRegistryError(error);
  }
}
