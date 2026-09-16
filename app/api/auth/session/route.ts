import { NextRequest, NextResponse } from "next/server";
import { ensureQid, verifyAccessToken } from "@/lib/supabase-auth";

export const runtime = "nodejs";

type SessionBody = {
  access_token?: unknown;
  refresh_token?: unknown;
  expires_in?: unknown;
};

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as SessionBody | null;
  if (
    typeof body?.access_token !== "string" ||
    typeof body.refresh_token !== "string" ||
    typeof body.expires_in !== "number"
  ) {
    return NextResponse.json({ error: "Invalid session payload." }, { status: 400 });
  }

  try {
    const user = await verifyAccessToken(body.access_token);
    const qid = await ensureQid(body.access_token, user.id);
    const response = NextResponse.json({ ok: true, qid, email: user.email ?? null });
    const secure = process.env.NODE_ENV === "production";
    response.cookies.set("cv1_access_token", body.access_token, {
      httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: Math.max(60, body.expires_in),
    });
    response.cookies.set("cv1_refresh_token", body.refresh_token, {
      httpOnly: true, secure, sameSite: "strict", path: "/api/auth", maxAge: 60 * 60 * 24 * 30,
    });
    return response;
  } catch (error) {
    console.error("Session establishment failed", error);
    return NextResponse.json({ error: "The sign-in link is invalid or expired." }, { status: 401 });
  }
}
