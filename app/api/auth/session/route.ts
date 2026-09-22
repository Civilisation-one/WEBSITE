import { NextRequest, NextResponse } from "next/server";
import { setAuthCookies } from "@/lib/auth-cookies";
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
    typeof body.expires_in !== "number" ||
    !Number.isFinite(body.expires_in) ||
    body.expires_in <= 0
  ) {
    return NextResponse.json({ error: "Invalid session payload." }, { status: 400 });
  }

  try {
    const user = await verifyAccessToken(body.access_token);
    const qid = await ensureQid(body.access_token, user.id);
    const response = NextResponse.json({ ok: true, qid, email: user.email ?? null });
    setAuthCookies(response, {
      accessToken: body.access_token,
      refreshToken: body.refresh_token,
      expiresIn: body.expires_in,
    });
    return response;
  } catch (error) {
    console.error("Session establishment failed", error);
    return NextResponse.json({ error: "The sign-in link is invalid or expired." }, { status: 401 });
  }
}
