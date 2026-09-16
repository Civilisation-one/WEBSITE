import { NextResponse } from "next/server";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete("cv1_access_token");
  response.cookies.delete("cv1_refresh_token");
  return response;
}
