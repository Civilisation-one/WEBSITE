import { NextResponse } from "next/server";
import { fetchLiveConnectors } from "@/lib/connectors/live";
import { CATALOGUE_ID, CATALOGUE_VERSION } from "@/lib/connectors/statistics";

export const dynamic = "force-dynamic";

export async function GET() {
  const payload = await fetchLiveConnectors();
  return NextResponse.json(
    {
      catalogueId: CATALOGUE_ID,
      catalogueVersion: CATALOGUE_VERSION,
      ...payload,
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900",
      },
    },
  );
}
