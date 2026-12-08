import { NextRequest, NextResponse } from "next/server";
import { getCountryByIso2 } from "@/lib/registry/repository";
import { isIso2, sanitizePublicCountry } from "@/lib/registry/validation";
import { handleRegistryError } from "@/app/api/v1/_auth";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ iso2: string }> },
) {
  const { iso2 } = await context.params;
  const normalized = iso2.toUpperCase();
  if (!isIso2(normalized)) {
    return NextResponse.json(
      { error: "Invalid ISO 3166-1 alpha-2 country code", code: "INVALID_ISO2" },
      { status: 400 },
    );
  }

  try {
    const country = await getCountryByIso2(normalized);
    if (!country) {
      return NextResponse.json(
        { error: "Country not found", code: "NOT_FOUND" },
        { status: 404 },
      );
    }
    return NextResponse.json({ country: sanitizePublicCountry(country) });
  } catch (error) {
    return handleRegistryError(error);
  }
}
