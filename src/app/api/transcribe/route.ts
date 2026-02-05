import { NextResponse } from "next/server";
import { createTranscription, createVoicemailFromTranscription } from "@/lib/voicemailDb";
import { parseVoicemailText, assessRelevance } from "@/lib/voicemailParser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_SIZE = 25 * 1024 * 1024;
const DEFAULT_MODEL = "whisper-1";
const SUPPORTED_EXTENSIONS = new Set([
  "flac", "mp3", "mp4", "mpeg", "mpga", "m4a", "ogg", "wav", "webm",
]);

function getFileExtension(fileName: string) {
  const parts = fileName.split(".");
  if (parts.length < 2) return "";
  return parts.pop()?.toLowerCase() ?? "";
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "Missing OPENAI_API_KEY." }, { status: 500 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart form data." }, { status: 400 });
  }

  const file = formData.get("file") ?? formData.get("audio");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Audio file is required." }, { status: 400 });
  }
  if (file.size === 0) {
    return NextResponse.json({ error: "Audio file is empty." }, { status: 400 });
  }
  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json({ error: "Audio file exceeds 25MB limit." }, { status: 413 });
  }
  const ext = getFileExtension(file.name);
  if (ext && !SUPPORTED_EXTENSIONS.has(ext)) {
    return NextResponse.json({ error: "Unsupported audio format." }, { status: 400 });
  }

  const modelValue = formData.get("model");
  const model =
    typeof modelValue === "string" && modelValue.trim().length > 0
      ? modelValue
      : DEFAULT_MODEL;
  const languageValue = formData.get("language");
  const promptValue = formData.get("prompt");
  const language = typeof languageValue === "string" ? languageValue : null;
  const prompt = typeof promptValue === "string" ? promptValue : null;

  const openAiForm = new FormData();
  openAiForm.append("file", file, file.name);
  openAiForm.append("model", model);
  if (language) openAiForm.append("language", language);
  if (prompt) openAiForm.append("prompt", prompt);

  const whisperRes = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: openAiForm,
  });

  if (!whisperRes.ok) {
    const err = await whisperRes.json().catch(() => null);
    const msg = (err as { error?: { message?: string } })?.error?.message ?? "OpenAI transcription failed.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }

  const data = (await whisperRes.json()) as { text?: string };
  const text = typeof data.text === "string" ? data.text.trim() : "";
  if (!text) {
    return NextResponse.json({ error: "OpenAI returned an empty transcript." }, { status: 502 });
  }

  const transcription = await createTranscription({
    text, model, language, prompt,
    fileName: file.name || null,
    mimeType: file.type || null,
    size: file.size,
  });

  // If ?ingest=true, also run GPT parsing and create a voicemail
  const url = new URL(request.url);
  const shouldIngest = url.searchParams.get("ingest") === "true";

  if (!shouldIngest) {
    return NextResponse.json({ transcription }, { status: 201 });
  }

  try {
    const parsed = await parseVoicemailText(apiKey, text);

    // Assess relevance with high certainty (temperature: 0)
    const relevance = await assessRelevance(apiKey, text);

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
      // Relevance filtering fields
      isRelevant: relevance.isRelevant,
      relevanceScore: relevance.relevanceScore,
      relevanceReason: relevance.relevanceReason,
      relevanceCategory: relevance.category,
    });
    return NextResponse.json({ transcription, voicemail, relevance }, { status: 201 });
  } catch (err) {
    // GPT or voicemail creation failed — return error details for debugging
    const message = err instanceof Error ? err.message : "Unknown error during voicemail creation";
    console.error("[transcribe/ingest] Failed to create voicemail:", message);
    return NextResponse.json(
      { transcription, voicemail: null, error: message },
      { status: 201 }
    );
  }
}
