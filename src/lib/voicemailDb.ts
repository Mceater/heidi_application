import "server-only";

import crypto from "node:crypto";
import { createClient, type Client } from "@libsql/client";
import type { Transcription } from "@/types/transcription";
import type { Voicemail } from "@/types/voicemail";
import { seedVoicemails } from "@/data/voicemailsSeed";

type VoicemailRow = {
  id: string;
  callerName: string;
  callerPhone: string;
  timestamp: string;
  duration: number;
  transcript: string;
  summary: string;
  intent: string;
  urgency: string;
  status: string;
  suggestedAction: string;
  patientId: string | null;
  assignedDoctor: string | null;
  nurseNote: string | null;
  audioUrl: string | null;
  intents: string | null;
  medications: string | null;
  conditions: string | null;
  deadline: string | null;
  deadlineDate: string | null;
  callbackWindow: string | null;
  actionItems: string | null;
  // Relevance filtering
  isRelevant: number | null;
  relevanceScore: number | null;
  relevanceReason: string | null;
  relevanceCategory: string | null;
};

type TranscriptionRow = {
  id: string;
  text: string;
  model: string;
  createdAt: string;
  language: string | null;
  prompt: string | null;
  fileName: string | null;
  mimeType: string | null;
  size: number | null;
};

export type VoicemailPatch = {
  status?: Voicemail["status"];
  assignedDoctor?: string | null;
  nurseNote?: string | null;
  actionItems?: string | null;
};

export type CreateTranscriptionInput = {
  text: string;
  model: string;
  language?: string | null;
  prompt?: string | null;
  fileName?: string | null;
  mimeType?: string | null;
  size?: number | null;
};

export type CreateVoicemailFromTranscriptionInput = {
  callerName: string;
  callerPhone: string;
  duration: number;
  transcript: string;
  summary: string;
  intent: Voicemail["intent"];
  urgency: Voicemail["urgency"];
  suggestedAction: string;
  intents?: Voicemail["intents"];
  medications?: string[];
  conditions?: string[];
  deadline?: string | null;
  deadlineDate?: string | null;
  callbackWindow?: string | null;
  actionItems?: Voicemail["actionItems"];
  // Relevance filtering
  isRelevant?: boolean;
  relevanceScore?: number;
  relevanceReason?: string;
  relevanceCategory?: Voicemail["relevanceCategory"];
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function parseJsonColumn<T>(val: string | null | undefined): T | undefined {
  if (!val) return undefined;
  try {
    return JSON.parse(val) as T;
  } catch {
    return undefined;
  }
}

function mapRow(row: VoicemailRow): Voicemail {
  return {
    id: row.id,
    callerName: row.callerName,
    callerPhone: row.callerPhone,
    timestamp: row.timestamp,
    duration: row.duration,
    transcript: row.transcript,
    summary: row.summary,
    intent: row.intent as Voicemail["intent"],
    urgency: row.urgency as Voicemail["urgency"],
    status: row.status as Voicemail["status"],
    suggestedAction: row.suggestedAction,
    patientId: row.patientId ?? undefined,
    assignedDoctor: row.assignedDoctor ?? undefined,
    nurseNote: row.nurseNote ?? undefined,
    audioUrl: row.audioUrl ?? undefined,
    intents: parseJsonColumn(row.intents),
    medications: parseJsonColumn(row.medications),
    conditions: parseJsonColumn(row.conditions),
    deadline: row.deadline ?? undefined,
    deadlineDate: row.deadlineDate ?? undefined,
    callbackWindow: row.callbackWindow ?? undefined,
    actionItems: parseJsonColumn(row.actionItems),
    // Relevance filtering - default to relevant if not set
    isRelevant: row.isRelevant === null ? true : row.isRelevant !== 0,
    relevanceScore: row.relevanceScore ?? 100,
    relevanceReason: row.relevanceReason ?? undefined,
    relevanceCategory: (row.relevanceCategory as Voicemail["relevanceCategory"]) ?? undefined,
  };
}

function mapTranscriptionRow(row: TranscriptionRow): Transcription {
  return {
    id: row.id,
    text: row.text,
    model: row.model,
    createdAt: row.createdAt,
    language: row.language ?? undefined,
    prompt: row.prompt ?? undefined,
    fileName: row.fileName ?? undefined,
    mimeType: row.mimeType ?? undefined,
    size: row.size ?? undefined,
  };
}

// ---------------------------------------------------------------------------
// Schema DDL
// ---------------------------------------------------------------------------

const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS voicemails (
    id TEXT PRIMARY KEY,
    callerName TEXT NOT NULL,
    callerPhone TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    duration INTEGER NOT NULL,
    transcript TEXT NOT NULL,
    summary TEXT NOT NULL,
    intent TEXT NOT NULL,
    urgency TEXT NOT NULL,
    status TEXT NOT NULL,
    suggestedAction TEXT NOT NULL,
    patientId TEXT,
    assignedDoctor TEXT,
    nurseNote TEXT,
    audioUrl TEXT,
    intents TEXT,
    medications TEXT,
    conditions TEXT,
    deadline TEXT,
    deadlineDate TEXT,
    callbackWindow TEXT,
    actionItems TEXT,
    isRelevant INTEGER DEFAULT 1,
    relevanceScore INTEGER DEFAULT 100,
    relevanceReason TEXT,
    relevanceCategory TEXT
  );
  CREATE TABLE IF NOT EXISTS transcriptions (
    id TEXT PRIMARY KEY,
    text TEXT NOT NULL,
    model TEXT NOT NULL,
    createdAt TEXT NOT NULL,
    language TEXT,
    prompt TEXT,
    fileName TEXT,
    mimeType TEXT,
    size INTEGER
  );
`;

// ---------------------------------------------------------------------------
// Turso/libSQL Client
// ---------------------------------------------------------------------------

const globalForDb = globalThis as unknown as { tursoClient?: Client };

function getClient(): Client {
  if (globalForDb.tursoClient) {
    return globalForDb.tursoClient;
  }

  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;

  let client: Client;

  if (url && authToken) {
    // Production: use Turso cloud
    client = createClient({ url, authToken });
  } else {
    // Local development: use local SQLite file
    client = createClient({ url: "file:.data/local.db" });
  }

  globalForDb.tursoClient = client;
  return client;
}

let dbInitialized = false;

async function ensureDbReady(): Promise<Client> {
  const client = getClient();

  if (dbInitialized) {
    return client;
  }

  // Create tables
  await client.executeMultiple(SCHEMA_SQL);

  // Migrate: add relevance columns if missing (for existing databases)
  const migrations = [
    "ALTER TABLE voicemails ADD COLUMN isRelevant INTEGER DEFAULT 1",
    "ALTER TABLE voicemails ADD COLUMN relevanceScore INTEGER DEFAULT 100",
    "ALTER TABLE voicemails ADD COLUMN relevanceReason TEXT",
    "ALTER TABLE voicemails ADD COLUMN relevanceCategory TEXT",
  ];
  for (const sql of migrations) {
    try {
      await client.execute(sql);
    } catch {
      // Column likely already exists, ignore
    }
  }

  // Check if we need to seed
  const result = await client.execute("SELECT COUNT(*) as count FROM voicemails");
  const count = (result.rows[0]?.count as number) ?? 0;

  if (count === 0) {
    // Seed the database
    for (const voicemail of seedVoicemails) {
      await client.execute({
        sql: `INSERT INTO voicemails (
          id, callerName, callerPhone, timestamp, duration,
          transcript, summary, intent, urgency, status,
          suggestedAction, patientId, assignedDoctor, nurseNote, audioUrl,
          intents, medications, conditions, deadline, deadlineDate, callbackWindow, actionItems
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          voicemail.id,
          voicemail.callerName,
          voicemail.callerPhone,
          voicemail.timestamp,
          voicemail.duration,
          voicemail.transcript,
          voicemail.summary,
          voicemail.intent,
          voicemail.urgency,
          voicemail.status,
          voicemail.suggestedAction,
          voicemail.patientId ?? null,
          voicemail.assignedDoctor ?? null,
          voicemail.nurseNote ?? null,
          voicemail.audioUrl ?? null,
          voicemail.intents ? JSON.stringify(voicemail.intents) : null,
          voicemail.medications ? JSON.stringify(voicemail.medications) : null,
          voicemail.conditions ? JSON.stringify(voicemail.conditions) : null,
          voicemail.deadline ?? null,
          voicemail.deadlineDate ?? null,
          voicemail.callbackWindow ?? null,
          voicemail.actionItems ? JSON.stringify(voicemail.actionItems) : null,
        ],
      });
    }
  }

  dbInitialized = true;
  return client;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function getVoicemails(): Promise<Voicemail[]> {
  const client = await ensureDbReady();
  const result = await client.execute("SELECT * FROM voicemails ORDER BY timestamp DESC");
  return result.rows.map((row) => mapRow(row as unknown as VoicemailRow));
}

export async function updateVoicemail(id: string, patch: VoicemailPatch): Promise<Voicemail | null> {
  const client = await ensureDbReady();

  const updates: string[] = [];
  const values: (string | null)[] = [];

  if (patch.status !== undefined) {
    updates.push("status = ?");
    values.push(patch.status);
  }
  if (patch.assignedDoctor !== undefined) {
    updates.push("assignedDoctor = ?");
    values.push(patch.assignedDoctor ?? null);
  }
  if (patch.nurseNote !== undefined) {
    updates.push("nurseNote = ?");
    values.push(patch.nurseNote ?? null);
  }
  if (patch.actionItems !== undefined) {
    updates.push("actionItems = ?");
    values.push(patch.actionItems ?? null);
  }

  if (updates.length === 0) {
    // No changes, just return current
    const result = await client.execute({ sql: "SELECT * FROM voicemails WHERE id = ?", args: [id] });
    const row = result.rows[0];
    return row ? mapRow(row as unknown as VoicemailRow) : null;
  }

  values.push(id);
  await client.execute({
    sql: `UPDATE voicemails SET ${updates.join(", ")} WHERE id = ?`,
    args: values,
  });

  const result = await client.execute({ sql: "SELECT * FROM voicemails WHERE id = ?", args: [id] });
  const row = result.rows[0];
  return row ? mapRow(row as unknown as VoicemailRow) : null;
}

export async function createTranscription(input: CreateTranscriptionInput): Promise<Transcription> {
  const client = await ensureDbReady();
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  await client.execute({
    sql: `INSERT INTO transcriptions (id, text, model, createdAt, language, prompt, fileName, mimeType, size)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      input.text,
      input.model,
      createdAt,
      input.language ?? null,
      input.prompt ?? null,
      input.fileName ?? null,
      input.mimeType ?? null,
      input.size ?? null,
    ],
  });

  return mapTranscriptionRow({
    id,
    text: input.text,
    model: input.model,
    createdAt,
    language: input.language ?? null,
    prompt: input.prompt ?? null,
    fileName: input.fileName ?? null,
    mimeType: input.mimeType ?? null,
    size: input.size ?? null,
  });
}

export async function createVoicemailFromTranscription(
  input: CreateVoicemailFromTranscriptionInput
): Promise<Voicemail> {
  const client = await ensureDbReady();
  const id = crypto.randomUUID();
  const timestamp = new Date().toISOString();

  await client.execute({
    sql: `INSERT INTO voicemails (
      id, callerName, callerPhone, timestamp, duration,
      transcript, summary, intent, urgency, status,
      suggestedAction, patientId, assignedDoctor, nurseNote, audioUrl,
      intents, medications, conditions, deadline, deadlineDate, callbackWindow, actionItems,
      isRelevant, relevanceScore, relevanceReason, relevanceCategory
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      input.callerName,
      input.callerPhone,
      timestamp,
      input.duration,
      input.transcript,
      input.summary,
      input.intent,
      input.urgency,
      "new",
      input.suggestedAction,
      null,
      null,
      null,
      null,
      input.intents ? JSON.stringify(input.intents) : null,
      input.medications ? JSON.stringify(input.medications) : null,
      input.conditions ? JSON.stringify(input.conditions) : null,
      input.deadline ?? null,
      input.deadlineDate ?? null,
      input.callbackWindow ?? null,
      input.actionItems ? JSON.stringify(input.actionItems) : null,
      input.isRelevant !== undefined ? (input.isRelevant ? 1 : 0) : 1,
      input.relevanceScore ?? 100,
      input.relevanceReason ?? null,
      input.relevanceCategory ?? null,
    ],
  });

  return {
    id,
    callerName: input.callerName,
    callerPhone: input.callerPhone,
    timestamp,
    duration: input.duration,
    transcript: input.transcript,
    summary: input.summary,
    intent: input.intent,
    urgency: input.urgency,
    status: "new",
    suggestedAction: input.suggestedAction,
    intents: input.intents,
    medications: input.medications,
    conditions: input.conditions,
    deadline: input.deadline ?? undefined,
    deadlineDate: input.deadlineDate ?? undefined,
    callbackWindow: input.callbackWindow ?? undefined,
    actionItems: input.actionItems,
    isRelevant: input.isRelevant ?? true,
    relevanceScore: input.relevanceScore ?? 100,
    relevanceReason: input.relevanceReason,
    relevanceCategory: input.relevanceCategory,
  };
}
