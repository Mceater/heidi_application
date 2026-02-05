"use client"

import type { Voicemail } from "@/types/voicemail";
import { AlertTriangle, Clock, CheckCircle, PhoneIncoming } from "lucide-react";

interface StatsBarProps {
  voicemails: Voicemail[];
}

export function StatsBar({ voicemails }: StatsBarProps) {
  const total = voicemails.length;
  const critical = voicemails.filter((v) => v.urgency === "critical").length;
  const newCount = voicemails.filter((v) => v.status === "new").length;
  const resolved = voicemails.filter((v) => v.status === "resolved").length;

  const stats = [
    { label: "Total", value: total, icon: PhoneIncoming, color: "text-foreground" },
    { label: "Critical", value: critical, icon: AlertTriangle, color: "text-red-500" },
    { label: "New", value: newCount, icon: Clock, color: "text-blue-500" },
    { label: "Resolved", value: resolved, icon: CheckCircle, color: "text-green-500" },
  ];

  return (
    <div className="flex gap-6">
      {stats.map((s) => (
        <div key={s.label} className="flex items-center gap-2">
          <s.icon className={`h-4 w-4 ${s.color}`} />
          <span className={`text-sm font-semibold ${s.color}`}>{s.value}</span>
          <span className="text-sm text-muted-foreground">{s.label}</span>
        </div>
      ))}
    </div>
  );
}
