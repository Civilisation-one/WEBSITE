import { formatQid } from "@/lib/qid";

export type AuthUser = {
  id: string;
  email?: string;
  app_metadata?: {
    registry_role?: string;
    role?: string;
  };
};
export type QidProfile = { qid: string; user_id: string };
export type RefreshedSession = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
};

function config() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (!url || !anonKey) throw new Error("Passwordless authentication is not configured");
  return { url, anonKey };
}

function headers(accessToken?: string) {
  const { anonKey } = config();
  return {
    apikey: anonKey,
    Authorization: `Bearer ${accessToken ?? anonKey}`,
    "Content-Type": "application/json",
  };
}

export async function requestMagicLink(email: string, redirectTo: string) {
  const { url } = config();
  const response = await fetch(`${url}/auth/v1/otp?redirect_to=${encodeURIComponent(redirectTo)}`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ email, create_user: true }),
    cache: "no-store",
  });
  if (!response.ok) {
    // Keep provider response bodies out of logs; they may contain user details.
    throw new Error(`Supabase OTP request failed (HTTP ${response.status})`);
  }
}

export async function refreshAccessToken(refreshToken: string): Promise<RefreshedSession> {
  const { url } = config();
  const response = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ refresh_token: refreshToken }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Authentication session could not be refreshed");

  const body = (await response.json()) as {
    access_token?: unknown;
    refresh_token?: unknown;
    expires_in?: unknown;
  };
  if (
    typeof body.access_token !== "string" ||
    typeof body.refresh_token !== "string" ||
    typeof body.expires_in !== "number" ||
    !Number.isFinite(body.expires_in) ||
    body.expires_in <= 0
  ) {
    throw new Error("Authentication refresh response is invalid");
  }
  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token,
    expiresIn: body.expires_in,
  };
}

export async function verifyAccessToken(accessToken: string): Promise<AuthUser> {
  const { url } = config();
  const response = await fetch(`${url}/auth/v1/user`, {
    headers: headers(accessToken),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Invalid or expired authentication token");
  const user = (await response.json()) as AuthUser;
  if (!user.id) throw new Error("Authentication response has no user identifier");
  return user;
}

export async function ensureQid(accessToken: string, userId: string): Promise<string> {
  const { url } = config();
  const insert = await fetch(`${url}/rest/v1/qid_profiles?on_conflict=user_id`, {
    method: "POST",
    headers: {
      ...headers(accessToken),
      Prefer: "resolution=ignore-duplicates,return=minimal",
    },
    body: JSON.stringify({ user_id: userId }),
    cache: "no-store",
  });
  if (!insert.ok) throw new Error("QID profile could not be created");

  const response = await fetch(
    `${url}/rest/v1/qid_profiles?user_id=eq.${encodeURIComponent(userId)}&select=qid,user_id&limit=1`,
    { headers: headers(accessToken), cache: "no-store" },
  );
  if (!response.ok) throw new Error("QID profile could not be read");
  const rows = (await response.json()) as QidProfile[];
  return formatQid(rows[0]?.qid);
}
