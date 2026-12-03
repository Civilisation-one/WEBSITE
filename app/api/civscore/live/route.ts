import { NextResponse } from "next/server";
import { fetchCountryLiveCivScore } from "@/lib/connectors/country-live";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const country = (searchParams.get("country") ?? "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) {
    return NextResponse.json(
      { error: "country query parameter must be a two-letter ISO 3166-1 alpha-2 code." },
      { status: 400 },
    );
  }

  const payload = await fetchCountryLiveCivScore(country);
  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900",
    },
  });
}
