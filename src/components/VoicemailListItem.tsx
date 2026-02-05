"use client"

import type { Voicemail } from "@/types/voicemail";
import { INTENT_LABELS, URGENCY_COLORS, STATUS_LABELS, INTENT_BADGE_COLORS } from "@/types/voicemail";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { StickyNote, AlertTriangle, Ban, Sparkles } from "lucide-react";

interface VoicemailListItemProps {
  voicemail: Voicemail;
  selected: boolean;
  onClick: () => void;
  isJustUploaded?: boolean;
}

function formatTime(timestamp: string) {
  const d = new Date(timestamp);
  return d.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit", hour12: true });
}

function formatDuration(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

const urgencyOrder = { critical: 0, high: 1, normal: 2, low: 3 };

export { urgencyOrder };

const statusVariant: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  new: "default",
  in_progress: "secondary",
  resolved: "outline",
  follow_up: "destructive",
};

export function VoicemailListItem({ voicemail, selected, onClick, isJustUploaded }: VoicemailListItemProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full text-left p-3 border-b border-border transition-colors hover:bg-accent/50",
        selected && "bg-accent",
        voicemail.status === "new" && "font-medium",
        isJustUploaded && "bg-emerald-50 border-l-4 border-l-emerald-500 animate-pulse"
      )}
    >
      <div className="flex items-start gap-2">
        <div
          className={cn(
            "mt-1.5 h-2.5 w-2.5 rounded-full shrink-0",
            URGENCY_COLORS[voicemail.urgency]
          )}
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm truncate">{voicemail.callerName}</span>
              {isJustUploaded && (
                <Badge className="text-[10px] px-1.5 py-0 bg-emerald-500 text-white border-emerald-600 shrink-0">
                  <Sparkles className="h-2.5 w-2.5 mr-0.5" />
                  Just uploaded
                </Badge>
              )}
            </div>
            <span className="text-xs text-muted-foreground shrink-0">
              {formatTime(voicemail.timestamp)}
            </span>
          </div>
          <div className="flex items-center gap-1.5 mt-1">
            <Badge variant="outline" className={cn("text-[10px] px-1.5 py-0", INTENT_BADGE_COLORS[voicemail.intent])}>
              {INTENT_LABELS[voicemail.intent]}
              {voicemail.intents && voicemail.intents.length > 1 && (
                <span className="ml-0.5 opacity-60">+{voicemail.intents.length - 1}</span>
              )}
            </Badge>
            <Badge variant={statusVariant[voicemail.status]} className="text-[10px] px-1.5 py-0">
              {STATUS_LABELS[voicemail.status]}
            </Badge>
            {voicemail.isRelevant === false && (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-gray-100 text-gray-600 border-gray-200">
                <Ban className="h-2.5 w-2.5 mr-0.5" />
                {voicemail.relevanceCategory === "spam" ? "Spam" : "Filtered"}
              </Badge>
            )}
            {voicemail.deadline && (
              <AlertTriangle className="h-3 w-3 text-amber-500 shrink-0" />
            )}
            {voicemail.nurseNote && (
              <StickyNote className="h-3 w-3 text-amber-500 shrink-0" />
            )}
            <span className="text-[10px] text-muted-foreground ml-auto">
              {formatDuration(voicemail.duration)}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
            {voicemail.summary}
          </p>
        </div>
      </div>
    </button>
  );
}
