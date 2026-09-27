import { verifyAccessToken } from "@/lib/supabase-auth";

export async function verifiedUser(token: string | undefined) {
  if (!token) throw new Error("UNAUTHENTICATED");
  try { return await verifyAccessToken(token); }
  catch { throw new Error("UNAUTHENTICATED"); }
}
export async function db<T>(token: string, table: string, query = "", method = "GET", body?: unknown): Promise<T> {
  const base = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const anon = process.env.SUPABASE_ANON_KEY;
  if (!base || !anon) throw new Error("DATABASE_UNAVAILABLE");
  const response = await fetch(base + "/rest/v1/" + table + query, {
    method,
    headers: {
      apikey: anon, authorization: "Bearer " + token,
      "content-type": "application/json", Prefer: "return=representation",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("DATABASE_REQUEST_FAILED");
  return response.json() as Promise<T>;
}
