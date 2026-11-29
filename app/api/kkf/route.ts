import { NextResponse } from "next/server";
import {
  KKF_VERSION,
  KOWALSKI_DOMAINS,
  PARAMETERS,
  TECHNOLOGY_DOMAINS,
  calculateAsymmetry,
  calculateKardashev,
  calculateKowalski,
} from "@/lib/kkf";

export const dynamic = "force-static";

/**
 * GET /api/kkf
 * Publishes the versioned framework contract. No real-world score is fabricated:
 * datasets remain UNAVAILABLE until verified assessments are admitted.
 */
export function GET() {
  const kowalski = calculateKowalski(null);
  const kardashev = calculateKardashev(null);
  const asymmetry = calculateAsymmetry(null, null);

  return NextResponse.json({
    framework: KKF_VERSION,
    publicationStatus: "SPECIFICATION_AVAILABLE_MEASUREMENTS_UNAVAILABLE",
    separation: {
      livingHuman: "KOWALSKI_M",
      nonLivingTechnologyAndInfrastructure: "KARDASHEV_K",
      interaction: "SEPARATE_RELATIONSHIP_RECORDS",
      institutions: "CONTEXTUAL_ACTORS_NOT_DIRECTLY_M_SCORED",
    },
    outputs: { K: kardashev, M: kowalski, A: asymmetry },
    kowalskiDomains: KOWALSKI_DOMAINS,
    kardashevDomains: TECHNOLOGY_DOMAINS,
    parametersVersion: PARAMETERS.version,
    speculativeExtension: {
      enabled: false,
      range: { min: PARAMETERS.theoretical.min, max: PARAMETERS.theoretical.max },
      status: "SPECULATIVE_NOT_EMPIRICALLY_MEASURABLE",
    },
    invariants: [
      "M accepts LIVING_HUMAN entities only.",
      "K accepts NON_LIVING_TECHNOLOGY and NON_LIVING_INFRASTRUCTURE entities only.",
      "AI capability is not a human wisdom measurement.",
      "Human wisdom is not a technological capability measurement.",
      "Interactions never merge entity identity or score.",
      "No combined CV score is calculated.",
      "Self-scoring and self-approval are prohibited.",
    ],
  }, {
    headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900" },
  });
}
