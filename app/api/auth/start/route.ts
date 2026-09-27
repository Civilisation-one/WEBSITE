import { NextRequest, NextResponse } from "next/server";
import { normalizeEmail } from "@/lib/qid";
import { requestMagicLink } from "@/lib/supabase-auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const email = normalizeEmail(body?.email);
  if (!email) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });

  const origin = process.env.APP_ORIGIN?.replace(/\/$/, "") ?? request.nextUrl.origin;
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) {
    console.error("QID registration unavailable: Supabase auth environment is incomplete");
    return NextResponse.json(
      { error: "Registration is not configured on this deployment. Contact the site administrator." },
      { status: 503 },
    );
  }
  try {
    await requestMagicLink(email, `${origin}/auth/callback`);
    // The same response is returned for registration and login to avoid account enumeration.
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Passwordless start failed", error);
    if (error instanceof Error && error.message.includes("HTTP 429")) {
      return NextResponse.json(
        { error: "Email sending limit reached. Wait before requesting another sign-in link." },
        { status: 429 },
      );
    }
    return NextResponse.json(
      { error: "Sign-in email unavailable. The email provider or its configuration needs attention." },
      { status: 503 },
    );
  }
}
