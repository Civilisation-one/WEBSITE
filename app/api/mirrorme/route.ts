import { NextResponse } from "next/server";

type ChatMessage = { role: "user" | "assistant"; content: string };
type Profile = { name?: string; location?: string; dream?: string };

const MAX_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 4000;

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "MirrorME is not configured: OPENAI_API_KEY is missing on the server." }, { status: 503 });

  let body: { messages?: ChatMessage[]; profile?: Profile };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON request." }, { status: 400 }); }

  const messages = body.messages;
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > MAX_MESSAGES) return NextResponse.json({ error: `Provide 1–${MAX_MESSAGES} messages.` }, { status: 400 });
  if (messages.some((message) => !["user", "assistant"].includes(message.role) || typeof message.content !== "string" || !message.content.trim() || message.content.length > MAX_MESSAGE_LENGTH)) return NextResponse.json({ error: `Every message must be valid and at most ${MAX_MESSAGE_LENGTH} characters.` }, { status: 400 });

  const profile = body.profile ?? {};
  const instructions = [
    "You are MirrorME, a personal reflection and goal-support assistant inside Civilisation.One.",
    "Be precise, kind, candid and practical. Never claim real-world execution, professional authority, consciousness, or perfect memory.",
    "Treat profile fields as user-provided context, not verified facts. Ask one useful follow-up question when it advances the user's goal.",
    `Name: ${profile.name || "not provided"}. Location: ${profile.location || "not provided"}. Dream goal: ${profile.dream || "not provided"}.`,
  ].join("\n");

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: process.env.OPENAI_MODEL || "gpt-5-mini", instructions, input: messages, max_output_tokens: 700 }),
      signal: AbortSignal.timeout(30000),
    });
    const data = await response.json();
    if (!response.ok) return NextResponse.json({ error: data?.error?.message || "The model provider rejected the request." }, { status: response.status });
    const output = data.output_text || data.output?.flatMap((item: { content?: Array<{ type?: string; text?: string }> }) => item.content ?? []).find((item: { type?: string }) => item.type === "output_text")?.text;
    if (!output) return NextResponse.json({ error: "The model returned no text output." }, { status: 502 });
    return NextResponse.json({ message: output });
  } catch (error) {
    const message = error instanceof Error && error.name === "TimeoutError" ? "MirrorME timed out. Please retry." : "MirrorME could not reach the model provider.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
