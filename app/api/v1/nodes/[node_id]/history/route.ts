import { NextRequest, NextResponse } from "next/server";
import { getNodeAuditHistory, getNodeById } from "@/lib/registry/repository";
import { isPubliclyVisibleNode, isUuid } from "@/lib/registry/validation";
import { handleRegistryError } from "@/app/api/v1/_auth";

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
    if (!node || !isPubliclyVisibleNode(node)) {
      return NextResponse.json(
        { error: "Node not found", code: "NOT_FOUND" },
        { status: 404 },
      );
    }

    const events = await getNodeAuditHistory(node_id);
    return NextResponse.json({
      node_id,
      events: events.map(({ actor_id: _omitted, ...event }) => {
        void _omitted;
        return event;
      }),
      count: events.length,
    });
  } catch (error) {
    return handleRegistryError(error);
  }
}
