import "server-only";

import type { Intent, Urgency } from "@/types/voicemail";

const POST_PROCESS_MODEL = "gpt-5-nano";

export interface ParsedVoicemail {
  callerName: string;
  callerPhone: string;
  transcript: string;
  summary: string;
  intent: Intent;
  urgency: Urgency;
  suggestedAction: string;
  intents: { intent: Intent; primary: boolean }[];
  medications: string[];
  conditions: string[];
  deadline: string | null;
  deadlineDate: string | null;
  callbackWindow: string | null;
  actionItems: string[];
}

const INTENTS: Intent[] = [
  "appointment_request",
  "prescription_refill",
  "urgent_medical",
  "billing",
  "lab_results",
  "general_inquiry",
  "cancellation",
];

const URGENCIES: Urgency[] = ["critical", "high", "normal", "low"];

const STRUCTURING_PROMPT = `You are a medical office voicemail processor. Given raw transcription text from a voicemail, return a JSON object with this exact schema (no markdown, no code fences, just valid JSON):

{
  "callerName": "caller's full name if stated, otherwise 'Unknown Caller'",
  "callerPhone": "callback number if stated, otherwise 'Unknown'",
  "transcript": "the full transcript cleaned up with proper punctuation, capitalization, and paragraph breaks",
  "summary": "1-2 sentence summary of what the caller needs",
  "intent": "the primary intent — one of: ${JSON.stringify(INTENTS)}",
  "intents": [{"intent": "...", "primary": true}, {"intent": "...", "primary": false}],
  "urgency": "one of: ${JSON.stringify(URGENCIES)}",
  "suggestedAction": "a brief one-line recommended next step for office staff",
  "actionItems": ["discrete action step 1", "discrete action step 2", ...],
  "medications": ["medication name and dosage if mentioned, e.g. 'Metformin 500mg'"],
  "conditions": ["medical conditions mentioned, e.g. 'type 2 diabetes'"],
  "deadline": "any time-sensitive deadline mentioned in natural language, e.g. 'Medication runs out in 3 days', or null if none",
  "deadlineDate": "ISO date string (YYYY-MM-DD) if a specific date can be inferred, otherwise null",
  "callbackWindow": "when the caller said they're available for a callback, e.g. 'After 2pm', 'Mornings only', or null if not mentioned"
}

Guidelines for classification:
- "critical": chest pain, difficulty breathing, allergic reactions, or other emergencies
- "high": fever, worsening symptoms, or time-sensitive medication needs
- "normal": routine appointments, general questions, lab result inquiries
- "low": non-urgent follow-ups, address changes, general billing questions

Guidelines for intents:
- Always include at least one intent marked as primary
- If the caller mentions multiple distinct needs (e.g. booking an appointment AND refilling a prescription), list each as a separate intent
- The primary intent should match the "intent" field

Guidelines for actionItems:
- Break down the suggested response into 2-4 discrete, checkable steps
- Each step should be a specific action (e.g. "Call patient back", "Issue Ventolin script to George St pharmacy")
- Order by priority

Guidelines for medications and conditions:
- Include dosage if mentioned
- Only include what is explicitly stated in the voicemail, do not infer

Guidelines for deadline:
- Only extract if the caller explicitly mentions a time constraint
- Examples: "medication runs out tomorrow", "surgery is next Tuesday", "need this before Friday"
- If a specific date can be determined, provide it as deadlineDate in YYYY-MM-DD format`;

export async function parseVoicemailText(
  apiKey: string,
  rawText: string
): Promise<ParsedVoicemail> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: POST_PROCESS_MODEL,
      messages: [
        { role: "system", content: STRUCTURING_PROMPT },
        { role: "user", content: rawText },
      ],
      temperature: 1,
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => null);
    const msg =
      (err as { error?: { message?: string } })?.error?.message ??
      `GPT post-processing failed: ${response.status}`;
    throw new Error(msg);
  }

  const result = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };

  const content = result.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error("Empty response from GPT post-processing");
  }

  return JSON.parse(content) as ParsedVoicemail;
}

// Relevance filtering types
export type RelevanceCategory = "medical_office" | "spam" | "wrong_number" | "irrelevant" | "uncertain";

export interface RelevanceResult {
  isRelevant: boolean;
  relevanceScore: number; // 0-100, 100 = definitely relevant
  relevanceReason: string;
  category: RelevanceCategory;
}

const RELEVANCE_PROMPT = `You are a medical office voicemail filter. Your job is to determine if a voicemail is relevant to a medical practice.

RELEVANT voicemails include:
- Patients calling about appointments (scheduling, canceling, rescheduling)
- Prescription refill requests
- Medical questions or concerns
- Lab result inquiries
- Billing questions about medical services
- Follow-up calls from patients
- Referrals from other medical providers
- Insurance inquiries related to medical care
- Patients reporting symptoms or health updates

IRRELEVANT voicemails include:
- Spam or robocalls (automated messages, telemarketing)
- Wrong numbers (caller clearly intended different recipient)
- Sales calls or solicitations (pharma reps selling, office supplies, etc.)
- Political calls or surveys
- Prank calls or nonsensical messages
- Calls with no clear medical purpose
- Background noise only / accidental dials

Analyze the voicemail transcript and return ONLY valid JSON (no markdown, no code fences):

{
  "isRelevant": true/false,
  "relevanceScore": 0-100 (100 = definitely relevant, 0 = definitely irrelevant),
  "relevanceReason": "Brief explanation of the classification",
  "category": "medical_office" | "spam" | "wrong_number" | "irrelevant" | "uncertain"
}

CRITICAL RULES:
- You must be HIGHLY CONFIDENT in your classification
- Only mark as relevant (isRelevant: true) if the voicemail CLEARLY relates to medical office business
- If there's ANY doubt, err on the side of marking relevant (isRelevant: true, category: "uncertain")
- Never filter out a potentially legitimate patient call
- Spam/robocalls should have relevanceScore < 20
- Legitimate medical calls should have relevanceScore > 80`;

/**
 * Assesses whether a voicemail transcript is relevant to a medical office.
 * Uses temperature: 0 for maximum determinism and consistency.
 * Defaults to "relevant" on any error to avoid losing legitimate calls.
 */
export async function assessRelevance(
  apiKey: string,
  transcript: string
): Promise<RelevanceResult> {
  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: POST_PROCESS_MODEL,
        messages: [
          { role: "system", content: RELEVANCE_PROMPT },
          { role: "user", content: transcript },
        ],
        temperature: 0, // Maximum determinism for high certainty
      }),
    });

    if (!response.ok) {
      // Default to relevant on error - don't filter out legitimate calls
      return {
        isRelevant: true,
        relevanceScore: 100,
        relevanceReason: "Could not assess relevance - defaulting to relevant",
        category: "uncertain",
      };
    }

    const result = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };

    const content = result.choices?.[0]?.message?.content?.trim();
    if (!content) {
      return {
        isRelevant: true,
        relevanceScore: 100,
        relevanceReason: "Empty response from relevance check - defaulting to relevant",
        category: "uncertain",
      };
    }

    const parsed = JSON.parse(content) as RelevanceResult;

    // Validate the response structure
    if (typeof parsed.isRelevant !== "boolean" || typeof parsed.relevanceScore !== "number") {
      return {
        isRelevant: true,
        relevanceScore: 100,
        relevanceReason: "Invalid response format - defaulting to relevant",
        category: "uncertain",
      };
    }

    return parsed;
  } catch {
    // Default to relevant on any error
    return {
      isRelevant: true,
      relevanceScore: 100,
      relevanceReason: "Error during relevance check - defaulting to relevant",
      category: "uncertain",
    };
  }
}
