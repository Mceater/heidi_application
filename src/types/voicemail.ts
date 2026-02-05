export type Intent =
  | "appointment_request"
  | "prescription_refill"
  | "urgent_medical"
  | "billing"
  | "lab_results"
  | "general_inquiry"
  | "cancellation";

export type Urgency = "critical" | "high" | "normal" | "low";

export type Status = "new" | "in_progress" | "resolved" | "follow_up";

export type RelevanceCategory = "medical_office" | "spam" | "wrong_number" | "irrelevant" | "uncertain";

export interface IntentItem {
  intent: Intent;
  primary: boolean;
}

export interface ActionItem {
  label: string;
  completed: boolean;
}

export interface Voicemail {
  id: string;
  callerName: string;
  callerPhone: string;
  timestamp: string;
  duration: number; // seconds
  transcript: string;
  summary: string;
  intent: Intent;
  urgency: Urgency;
  status: Status;
  suggestedAction: string;
  patientId?: string;
  assignedDoctor?: string;
  nurseNote?: string;
  audioUrl?: string;
  // Enhanced analysis fields
  intents?: IntentItem[];
  medications?: string[];
  conditions?: string[];
  deadline?: string | null;
  deadlineDate?: string | null;
  callbackWindow?: string | null;
  actionItems?: ActionItem[];
  // Relevance filtering fields
  isRelevant?: boolean;
  relevanceScore?: number;
  relevanceReason?: string;
  relevanceCategory?: RelevanceCategory;
}

export const DOCTORS = ["Dr. Patel", "Dr. Nguyen", "Dr. Lee"] as const;

export const INTENT_BADGE_COLORS: Record<Intent, string> = {
  appointment_request: "bg-purple-100 text-purple-700 border-purple-200",
  prescription_refill: "bg-green-100 text-green-700 border-green-200",
  urgent_medical: "bg-red-100 text-red-700 border-red-200",
  billing: "bg-amber-100 text-amber-700 border-amber-200",
  lab_results: "bg-cyan-100 text-cyan-700 border-cyan-200",
  general_inquiry: "bg-slate-100 text-slate-700 border-slate-200",
  cancellation: "bg-orange-100 text-orange-700 border-orange-200",
};

export const INTENT_LABELS: Record<Intent, string> = {
  appointment_request: "Appointment",
  prescription_refill: "Prescription",
  urgent_medical: "Urgent Medical",
  billing: "Billing",
  lab_results: "Lab Results",
  general_inquiry: "General",
  cancellation: "Cancellation",
};

export const URGENCY_COLORS: Record<Urgency, string> = {
  critical: "bg-red-500",
  high: "bg-orange-400",
  normal: "bg-blue-400",
  low: "bg-slate-300",
};

export const STATUS_LABELS: Record<Status, string> = {
  new: "New",
  in_progress: "In Progress",
  resolved: "Resolved",
  follow_up: "Follow Up",
};
