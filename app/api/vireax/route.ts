import { NextRequest, NextResponse } from "next/server";
import { db, verifiedUser } from "@/lib/vireax-db";
import { createBrief, isRecord, isUuid, validateObservation, type Brief, type Decision, type Observation } from "@/lib/vireax";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function failure(error: unknown) {
  const message = error instanceof Error ? error.message : "UNKNOWN_ERROR";
  if (message === "UNAUTHENTICATED") return NextResponse.json({ error: "Sign in to use VIREÁX." }, { status: 401 });
  if (message === "DATABASE_UNAVAILABLE" || message === "DATABASE_REQUEST_FAILED") {
    return NextResponse.json({ error: "VIREÁX storage is unavailable. Check the migration and Supabase configuration." }, { status: 503 });
  }
  return NextResponse.json({ error: message }, { status: 400 });
}
function noStore(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "cache-control": "no-store" } });
}
export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get("cv1_access_token")?.value;
    const user = await verifiedUser(token);
    const [observations, briefs, decisions] = await Promise.all([
      db<Observation[]>(token!, "vireax_observations", "?select=id,owner_id,sector,metric,value,unit,observed_at,source_url,visibility,created_at&order=created_at.desc&limit=80"),
      db<Brief[]>(token!, "vireax_briefs", "?select=*&order=created_at.desc&limit=30"),
      db<Decision[]>(token!, "vireax_decisions", "?select=id,brief_id,decision,rationale,decided_at&order=decided_at.desc&limit=30"),
    ]);
    return noStore({
      observations: observations.map(({ owner_id, ...item }) => ({ ...item, mine: owner_id === user.id })),
      briefs, decisions, authority: "ADVISORY_ONLY",
    });
  } catch (error) { return failure(error); }
}
export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return noStore({ error: "Same-origin request required." }, 403);
  }
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return noStore({ error: "JSON content type required." }, 415);
  }
  try {
    const token = request.cookies.get("cv1_access_token")?.value;
    const user = await verifiedUser(token);
    const body: unknown = await request.json();
    if (!isRecord(body)) throw new Error("Invalid request.");
    if (body.action === "observe") {
      const observation = validateObservation(body.observation);
      const rows = await db<Observation[]>(token!, "vireax_observations", "?select=*", "POST", {
        ...observation, owner_id: user.id,
      });
      return noStore({ observation: rows[0] }, 201);
    }
    if (body.action === "brief") {
      const ids = body.observationIds;
      if (!Array.isArray(ids) || ids.length < 2 || ids.length > 8 || !ids.every(isUuid) || new Set(ids).size !== ids.length) {
        throw new Error("Select 2–8 unique observations.");
      }
      const rows = await db<Observation[]>(token!, "vireax_observations",
        "?select=id,sector,metric,value,unit,observed_at,source_url,visibility,created_at&limit=8&id=in.(" + ids.join(",") + ")");
      if (rows.length !== ids.length) throw new Error("Some observations are unavailable.");
      const brief = createBrief(rows);
      const saved = await db<Brief[]>(token!, "vireax_briefs", "?select=*", "POST", { ...brief, owner_id: user.id });
      return noStore({ brief: saved[0] }, 201);
    }
    if (body.action === "withdraw") {
      if (!isUuid(body.observationId)) throw new Error("Invalid observation ID.");
      const rows = await db<Observation[]>(token!, "vireax_observations",
        "?select=id&id=eq." + body.observationId + "&owner_id=eq." + user.id, "DELETE");
      if (rows.length !== 1) throw new Error("Observation not found or already withdrawn.");
      return noStore({ withdrawn: rows[0].id });
    }
    if (body.action === "decide") {
      if (!isUuid(body.briefId)) throw new Error("Invalid brief ID.");
      if (body.decision !== "approved_for_review" && body.decision !== "rejected") throw new Error("Invalid decision.");
      const rationale = typeof body.rationale === "string" ? body.rationale.trim() : "";
      if (rationale.length < 10 || rationale.length > 500) throw new Error("Rationale must be 10–500 characters.");
      const rows = await db<Decision[]>(token!, "vireax_decisions", "?select=*", "POST", {
        owner_id: user.id, brief_id: body.briefId, decision: body.decision, rationale,
      });
      return noStore({ decision: rows[0], executionPerformed: false }, 201);
    }
    throw new Error("Unknown action.");
  } catch (error) { return failure(error); }
}
