import { NextResponse } from "next/server";
import feed from "@/data/gtims-feed.example.json";
import { buildDashboard, HORIZONS, type Horizon, type ThreatRecord, type ThresholdSet } from "@/lib/gtims";

/**
 * GET /api/gtims?horizon=1y — Global Threat Observatory view model (GTIMS-001).
 *
 * Serves the EXAMPLE feed until estimates arrive through the civ-intelligence-layer
 * GTIMS-001 admission gate; `example: true` lets the display say so.
 */
export const revalidate = 300;

export function GET(request: Request) {
  const horizon = new URL(request.url).searchParams.get("horizon") ?? "1y";
  if (!HORIZONS.includes(horizon as Horizon)) {
    return NextResponse.json({ error: `horizon must be one of ${HORIZONS.join(", ")}` }, { status: 400 });
  }
  const model = buildDashboard(
    feed.records as unknown as ThreatRecord[],
    feed.thresholds as unknown as ThresholdSet[],
    horizon as Horizon,
  );
  return NextResponse.json(
    { example: true, notice: feed._notice, ...model },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900" } },
  );
}
