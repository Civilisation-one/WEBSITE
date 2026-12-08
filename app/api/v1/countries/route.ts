import { NextResponse } from "next/server";
import { listCountries } from "@/lib/registry/repository";
import { sanitizePublicCountry } from "@/lib/registry/validation";
import { handleRegistryError } from "@/app/api/v1/_auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const countries = await listCountries();
    return NextResponse.json({
      countries: countries.map(sanitizePublicCountry),
      count: countries.length,
    });
  } catch (error) {
    return handleRegistryError(error);
  }
}
