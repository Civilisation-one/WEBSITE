import { NextRequest, NextResponse } from "next/server";
import { clearAuthCookies, setAuthCookies } from "@/lib/auth-cookies";
import { ensureQid, refreshAccessToken, verifyAccessToken } from "@/lib/supabase-auth";

export const runtime = "nodejs";

async function authenticatedResponse(accessToken: string) {
  const user = await verifyAccessToken(accessToken);
  const qid = await ensureQid(accessToken, user.id);
  return { user, qid };
}

function unauthorized() {
  const response = NextResponse.json({ authenticated: false }, { status: 401 });
  clearAuthCookies(response);
  return response;
}

export async function GET(request: NextRequest) {
  const accessToken = request.cookies.get("cv1_access_token")?.value;
  const refreshToken = request.cookies.get("cv1_refresh_token")?.value;

  if (accessToken) {
    try {
      const { user, qid } = await authenticatedResponse(accessToken);
      return NextResponse.json({ authenticated: true, qid, email: user.email ?? null });
    } catch {
      // A short-lived access token may have expired; attempt one server-side refresh.
    }
  }

  if (!refreshToken) return unauthorized();

  try {
    const session = await refreshAccessToken(refreshToken);
    const { user, qid } = await authenticatedResponse(session.accessToken);
    const response = NextResponse.json({
      authenticated: true,
      qid,
      email: user.email ?? null,
    });
    setAuthCookies(response, session);
    return response;
  } catch {
    return unauthorized();
  }
}
