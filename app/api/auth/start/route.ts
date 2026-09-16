import { NextRequest, NextResponse } from "next/server";
import { normalizeEmail } from "@/lib/qid";
import { requestMagicLink } from "@/lib/supabase-auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const email = normalizeEmail(body?.email);
  if (!email) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });

  const origin = process.env.APP_ORIGIN?.replace(/\/$/, "") ?? request.nextUrl.origin;
  try {
    await requestMagicLink(email, `${origin}/auth/callback`);
    // The same response is returned for registration and login to avoid account enumeration.
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Passwordless start failed", error);
    return NextResponse.json({ error: "Sign-in email unavailable. Try again later." }, { status: 503 });
  }
}
