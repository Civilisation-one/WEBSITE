import { NextResponse } from "next/server";
import {
  ConnectorDataError,
  ConnectorNotConfiguredError,
  OPERATIONAL_CONNECTORS,
  retrieveConnectorObservation,
  type OperationalConnectorId,
} from "@/lib/connectors/operational";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/civscore/connectors — register, or retrieve one raw source observation. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const connector = url.searchParams.get("connector");
  if (!connector) {
    return NextResponse.json({
      catalogue: "C1-DFC-003",
      status: "PARTIAL_OPERATIONAL",
      connectors: OPERATIONAL_CONNECTORS,
      invariant: "Retrieved observations remain UNVERIFIED until independently assessed.",
    }, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" } });
  }
  const selected = OPERATIONAL_CONNECTORS.find((item) => item.id === connector);
  if (!selected) return NextResponse.json({ error: "Unknown connector." }, { status: 400 });
  const country = url.searchParams.get("country") ?? "GB";
  const year = Number(url.searchParams.get("year") ?? new Date().getUTCFullYear() - 1);
  try {
    const observation = await retrieveConnectorObservation(connector as OperationalConnectorId, country, year);
    return NextResponse.json({
      catalogue: "C1-DFC-003", retrieval: "SUCCESS", verification: "NOT_PERFORMED", observation,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ConnectorNotConfiguredError) {
      return NextResponse.json({ catalogue: "C1-DFC-003", retrieval: "NOT_CONFIGURED", connector: error.connectorId, error: error.message }, { status: 501 });
    }
    if (error instanceof ConnectorDataError) {
      return NextResponse.json({ retrieval: "FAILED", error: error.message }, { status: 502 });
    }
    return NextResponse.json({ retrieval: "FAILED", error: "Unexpected connector failure." }, { status: 502 });
  }
}
