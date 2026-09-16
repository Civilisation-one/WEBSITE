import { NextRequest, NextResponse } from "next/server";
import { ensureQid, verifyAccessToken } from "@/lib/supabase-auth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const token = request.cookies.get("cv1_access_token")?.value;
  if (!token) return NextResponse.json({ authenticated: false }, { status: 401 });

  try {
    const user = await verifyAccessToken(token);
    const qid = await ensureQid(token, user.id);
    return NextResponse.json({ authenticated: true, qid, email: user.email ?? null });
  } catch {
    const response = NextResponse.json({ authenticated: false }, { status: 401 });
    response.cookies.delete("cv1_access_token");
    response.cookies.delete("cv1_refresh_token");
    return response;
  }
}
