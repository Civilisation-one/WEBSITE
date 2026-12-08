import { NextRequest, NextResponse } from "next/server";
import { getNodeById, requestNodeVerification } from "@/lib/registry/repository";
import { canRequestVerification } from "@/lib/registry/permissions";
import { isUuid } from "@/lib/registry/validation";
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

  try {
    const node = await getNodeById(node_id, true);
    if (!node) {
      return NextResponse.json(
        { error: "Node not found", code: "NOT_FOUND" },
        { status: 404 },
      );
    }
    if (!canRequestVerification(actor, node)) {
      return NextResponse.json(
        { error: "Not authorized to request verification for this node", code: "FORBIDDEN" },
        { status: 403 },
      );
    }
    const updated = await requestNodeVerification(node_id);
    return NextResponse.json({ node: updated }, { status: 202 });
  } catch (error) {
    return handleRegistryError(error);
  }
}
