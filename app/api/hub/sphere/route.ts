import { NextResponse } from "next/server";
import { createPayload } from "@/lib/hubData";

export const revalidate = 30;

export function GET() {
  return NextResponse.json(createPayload(), {
    headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120" },
  });
}
