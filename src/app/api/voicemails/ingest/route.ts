import { NextResponse } from "next/server";
import { createVoicemailFromTranscription } from "@/lib/voicemailDb";
import { parseVoicemailText } from "@/lib/voicemailParser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "Missing OPENAI_API_KEY." }, { status: 500 });
  }

  let body: { text?: string };
  try {
    body = (await request.json()) as { text?: string };
  } catch {
    return NextResponse.json({ error: "Expected JSON body with a 'text' field." }, { status: 400 });
  }

  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text) {
    return NextResponse.json({ error: "The 'text' field is required and must be non-empty." }, { status: 400 });
  }

  const parsed = await parseVoicemailText(apiKey, text);

  const voicemail = await createVoicemailFromTranscription({
    callerName: parsed.callerName,
    callerPhone: parsed.callerPhone,
    duration: 0,
    transcript: parsed.transcript,
    summary: parsed.summary,
    intent: parsed.intent,
    urgency: parsed.urgency,
    suggestedAction: parsed.suggestedAction,
    intents: parsed.intents,
    medications: parsed.medications,
    conditions: parsed.conditions,
    deadline: parsed.deadline,
    deadlineDate: parsed.deadlineDate,
    callbackWindow: parsed.callbackWindow,
    actionItems: parsed.actionItems?.map((label) => ({ label, completed: false })),
  });

  return NextResponse.json({ voicemail }, { status: 201 });
}
