import { NextResponse } from "next/server";
import { listCountries } from "@/lib/registry/repository";
import {
  VALID_COUNTRY_CLASSIFICATIONS,
  VALID_NODE_TYPES,
  VALID_QUALITY_STATUSES,
  VALID_VISIBILITIES,
} from "@/lib/registry/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const contract = {
    specification: "C1-WEB-V2-001",
    version: "1.0",
    nodeTypes: VALID_NODE_TYPES,
    countryClassifications: VALID_COUNTRY_CLASSIFICATIONS,
    visibilities: VALID_VISIBILITIES,
    qualityStatuses: VALID_QUALITY_STATUSES,
    endpoints: {
      public: [
        "GET /api/v1/registry",
        "GET /api/v1/countries",
        "GET /api/v1/countries/{iso2}",
        "GET /api/v1/countries/{iso2}/nodes",
        "GET /api/v1/nodes/{node_id}",
        "GET /api/v1/nodes/{node_id}/history",
      ],
      authenticated: [
        "POST /api/v1/nodes",
        "PATCH /api/v1/nodes/{node_id}",
        "POST /api/v1/nodes/{node_id}/attestations",
        "POST /api/v1/nodes/{node_id}/telemetry",
        "POST /api/v1/nodes/{node_id}/verification",
        "POST /api/v1/nodes/{node_id}/suspend",
      ],
    },
  };

  try {
    const countries = await listCountries();
    return NextResponse.json({
      ...contract,
      databaseStatus: "CONNECTED",
      countryCount: countries.length,
    });
  } catch {
    return NextResponse.json({
      ...contract,
      databaseStatus: "UNAVAILABLE",
      countryCount: null,
    });
  }
}
