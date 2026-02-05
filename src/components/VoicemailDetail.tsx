"use client"

import { useState, useCallback } from "react";
import type { Voicemail, Status, ActionItem } from "@/types/voicemail";
import { INTENT_LABELS, STATUS_LABELS, URGENCY_COLORS, INTENT_BADGE_COLORS } from "@/types/voicemail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  Phone,
  Clock,
  User,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  CheckCircle,
  CalendarClock,
  UserPlus,
  UserCheck,
  Volume2,
  AlertTriangle,
  Pill,
  Stethoscope,
  PhoneCall,
} from "lucide-react";
import { ForwardToDoctor } from "@/components/ForwardToDoctor";
import { AudioPlayer } from "@/components/AudioPlayer";

interface VoicemailDetailProps {
  voicemail: Voicemail;
  onStatusChange: (id: string, status: Status) => void;
  onAssignDoctor: (id: string, doctor: string) => void;
  onNoteChange: (id: string, note: string) => void;
  onActionItemToggle?: (id: string, actionItems: ActionItem[]) => void;
}

function formatDateTime(timestamp: string) {
  const d = new Date(timestamp);
  return d.toLocaleString("en-AU", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function formatDuration(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${s}s`;
}

const urgencyLabel: Record<string, string> = {
  critical: "Critical",
  high: "High",
  normal: "Normal",
  low: "Low",
};

const urgencyBadgeClass: Record<string, string> = {
  critical: "bg-red-100 text-red-700 border-red-200",
  high: "bg-orange-100 text-orange-700 border-orange-200",
  normal: "bg-blue-100 text-blue-700 border-blue-200",
  low: "bg-slate-100 text-slate-600 border-slate-200",
};

export function VoicemailDetail({ voicemail, onStatusChange, onAssignDoctor, onNoteChange, onActionItemToggle }: VoicemailDetailProps) {
  const [showTranscript, setShowTranscript] = useState(false);
  const [showForwardDialog, setShowForwardDialog] = useState(false);
  const [isEditingNote, setIsEditingNote] = useState(false);
  const [noteText, setNoteText] = useState("");

  const handleActionItemToggle = useCallback(
    (index: number) => {
      if (!voicemail.actionItems || !onActionItemToggle) return;
      const updated = voicemail.actionItems.map((item, i) =>
        i === index ? { ...item, completed: !item.completed } : item
      );
      onActionItemToggle(voicemail.id, updated);
    },
    [voicemail.id, voicemail.actionItems, onActionItemToggle]
  );

  const completedCount = voicemail.actionItems?.filter((i) => i.completed).length ?? 0;
  const totalCount = voicemail.actionItems?.length ?? 0;

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                "h-3 w-3 rounded-full",
                URGENCY_COLORS[voicemail.urgency]
              )}
            />
            <h2 className="text-lg font-semibold">{voicemail.callerName}</h2>
          </div>
          <Select
            value={voicemail.status}
            onValueChange={(val) => onStatusChange(voicemail.id, val as Status)}
          >
            <SelectTrigger className="w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="new">New</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="follow_up">Follow Up</SelectItem>
              <SelectItem value="resolved">Resolved</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground flex-wrap">
          <span className="flex items-center gap-1">
            <Phone className="h-3.5 w-3.5" />
            {voicemail.callerPhone}
          </span>
          {voicemail.callbackWindow && (
            <span className="flex items-center gap-1 text-emerald-600">
              <PhoneCall className="h-3.5 w-3.5" />
              {voicemail.callbackWindow}
            </span>
          )}
          <span className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {formatDateTime(voicemail.timestamp)} · {formatDuration(voicemail.duration)}
          </span>
          {voicemail.patientId && (
            <span className="flex items-center gap-1">
              <User className="h-3.5 w-3.5" />
              {voicemail.patientId}
            </span>
          )}
          {voicemail.assignedDoctor && (
            <span className="flex items-center gap-1">
              <UserCheck className="h-3.5 w-3.5" />
              {voicemail.assignedDoctor}
            </span>
          )}
        </div>

        <div className="flex gap-2 mt-3 flex-wrap">
          <Badge variant="outline" className={urgencyBadgeClass[voicemail.urgency]}>
            {urgencyLabel[voicemail.urgency]}
          </Badge>
          {/* Multi-intent badges */}
          {voicemail.intents && voicemail.intents.length > 0 ? (
            voicemail.intents.map((item, i) => (
              <Badge
                key={i}
                variant="outline"
                className={cn(
                  INTENT_BADGE_COLORS[item.intent],
                  !item.primary && "opacity-60"
                )}
              >
                {INTENT_LABELS[item.intent]}
                {!item.primary && " (secondary)"}
              </Badge>
            ))
          ) : (
            <Badge variant="outline" className={INTENT_BADGE_COLORS[voicemail.intent]}>
              {INTENT_LABELS[voicemail.intent]}
            </Badge>
          )}
          <Badge variant="secondary">{STATUS_LABELS[voicemail.status]}</Badge>
        </div>
      </div>

      <Separator />

      {/* Deadline warning */}
      {voicemail.deadline && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="p-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
              <div>
                <span className="text-sm font-medium text-amber-800">Time-sensitive: </span>
                <span className="text-sm text-amber-700">{voicemail.deadline}</span>
                {voicemail.deadlineDate && (
                  <span className="text-xs text-amber-500 ml-2">({voicemail.deadlineDate})</span>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Clinical Context */}
      {((voicemail.medications && voicemail.medications.length > 0) ||
        (voicemail.conditions && voicemail.conditions.length > 0)) && (
        <div>
          <h3 className="text-sm font-medium mb-2">Clinical Context</h3>
          <div className="flex flex-wrap gap-1.5">
            {voicemail.medications?.map((med, i) => (
              <Badge key={`med-${i}`} variant="outline" className="bg-violet-50 text-violet-700 border-violet-200">
                <Pill className="h-3 w-3 mr-1" />
                {med}
              </Badge>
            ))}
            {voicemail.conditions?.map((cond, i) => (
              <Badge key={`cond-${i}`} variant="outline" className="bg-teal-50 text-teal-700 border-teal-200">
                <Stethoscope className="h-3 w-3 mr-1" />
                {cond}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {/* Summary */}
      <div>
        <h3 className="text-sm font-medium mb-2">Summary</h3>
        <p className="text-sm text-foreground leading-relaxed">{voicemail.summary}</p>
      </div>

      {/* Action Items Checklist */}
      {voicemail.actionItems && voicemail.actionItems.length > 0 ? (
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-medium">Action Items</h3>
              </div>
              <span className="text-xs text-muted-foreground">
                {completedCount}/{totalCount} done
              </span>
            </div>
            <div className="space-y-2">
              {voicemail.actionItems.map((item, i) => (
                <div key={i} className="flex items-start gap-2">
                  <Checkbox
                    id={`action-${voicemail.id}-${i}`}
                    checked={item.completed}
                    onCheckedChange={() => handleActionItemToggle(i)}
                    className="mt-0.5"
                  />
                  <label
                    htmlFor={`action-${voicemail.id}-${i}`}
                    className={cn(
                      "text-sm cursor-pointer",
                      item.completed && "line-through text-muted-foreground"
                    )}
                  >
                    {item.label}
                  </label>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="p-4">
            <div className="flex items-start gap-2">
              <Lightbulb className="h-4 w-4 text-primary mt-0.5 shrink-0" />
              <div>
                <h3 className="text-sm font-medium mb-1">Suggested Action</h3>
                <p className="text-sm text-foreground">{voicemail.suggestedAction}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick Actions */}
      <div className="flex gap-2 flex-wrap">
        <Button
          size="sm"
          variant="default"
          onClick={() => onStatusChange(voicemail.id, "resolved")}
        >
          <CheckCircle className="h-3.5 w-3.5 mr-1.5" />
          Mark Resolved
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => onStatusChange(voicemail.id, "follow_up")}
        >
          <CalendarClock className="h-3.5 w-3.5 mr-1.5" />
          Follow Up
        </Button>
        <Button size="sm" variant="outline" asChild>
          <a href={`tel:${voicemail.callerPhone.replace(/\s/g, "")}`}>
            <Phone className="h-3.5 w-3.5 mr-1.5" />
            Call Back
          </a>
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setShowForwardDialog(true)}
        >
          <UserPlus className="h-3.5 w-3.5 mr-1.5" />
          Forward to Doctor
        </Button>
      </div>

      <Separator />

      {/* Nurse Notes */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-medium">Nurse Notes</h3>
          {!isEditingNote && (
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs"
              onClick={() => {
                setNoteText(voicemail.nurseNote ?? "");
                setIsEditingNote(true);
              }}
            >
              {voicemail.nurseNote ? "Edit" : "Add Note"}
            </Button>
          )}
        </div>

        {isEditingNote ? (
          <div className="space-y-2">
            <Textarea
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Add notes for staff handover..."
              className="min-h-[80px] text-sm"
            />
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={() => {
                  onNoteChange(voicemail.id, noteText);
                  setIsEditingNote(false);
                }}
              >
                Save
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setNoteText("");
                  setIsEditingNote(false);
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : voicemail.nurseNote ? (
          <p className="text-sm bg-amber-50 border border-amber-200 rounded-md p-3 text-amber-900">
            {voicemail.nurseNote}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground italic">No notes yet.</p>
        )}
      </div>

      <Separator />

      {/* Transcript */}
      <div>
        <button
          onClick={() => setShowTranscript(!showTranscript)}
          className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          {showTranscript ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
          Full Transcript
        </button>
        {showTranscript && (
          <p className="mt-3 text-sm text-muted-foreground leading-relaxed bg-muted/50 rounded-md p-4">
            {voicemail.transcript}
          </p>
        )}
      </div>

      {/* Audio Playback — secondary */}
      {voicemail.audioUrl && (
        <>
          <Separator />
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Volume2 className="h-4 w-4 text-muted-foreground" />
              <h3 className="text-sm font-medium text-muted-foreground">Original Recording</h3>
            </div>
            <AudioPlayer duration={voicemail.duration} />
          </div>
        </>
      )}

      <ForwardToDoctor
        voicemail={voicemail}
        open={showForwardDialog}
        onOpenChange={setShowForwardDialog}
        onForward={onAssignDoctor}
      />
    </div>
  );
}
