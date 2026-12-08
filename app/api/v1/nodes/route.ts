import { NextRequest, NextResponse } from "next/server";
import { createNodeProposal } from "@/lib/registry/repository";
import { canCreateNode } from "@/lib/registry/permissions";
import { validateCreateNodeInput } from "@/lib/registry/validation";
import { handleRegistryError, requireAuthenticatedActor } from "@/app/api/v1/_auth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const actor = await requireAuthenticatedActor(request, "MEMBER");
  if (actor instanceof NextResponse) return actor;
  if (!canCreateNode(actor)) {
    return NextResponse.json(
      { error: "Insufficient permissions to propose a node", code: "FORBIDDEN" },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body", code: "INVALID_JSON" },
      { status: 400 },
    );
  }

  const parsed = validateCreateNodeInput(body);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error, code: "VALIDATION_ERROR" },
      { status: 400 },
    );
  }

  try {
    const node = await createNodeProposal(actor.userId, parsed.data);
    return NextResponse.json({ node }, { status: 201 });
  } catch (error) {
    return handleRegistryError(error);
  }
}
