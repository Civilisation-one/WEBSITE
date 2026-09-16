import { formatQid } from "@/lib/qid";

export type AuthUser = { id: string; email?: string };
export type QidProfile = { qid: string; user_id: string };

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
  const response = await fetch(`${url}/auth/v1/otp`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ email, create_user: true, options: { email_redirect_to: redirectTo } }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("The sign-in email could not be sent");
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
